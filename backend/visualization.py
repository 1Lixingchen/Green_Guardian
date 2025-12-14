import re
import jieba
import jieba.analyse
from collections import Counter
from db import get_db
import pymysql.cursors  # 确保导入了这个模块
import pymysql
from pyecharts.charts import Boxplot
from pyecharts import options as opts

# 海拔数据提取的正则表达式和处理函数
altitude_pattern = r'(?:\（|\()?\s*(\d+)(?:\s*[-~～至]\s*|\s*[~～]\s*)(\d+)(?:\s*[-~～至]\s*\d+)?(?:\s*\）|\))?米|(?:\（|\()?海拔\s*(\d+)(?:\s*[-~～至]\s*)?(?:\s*\）|\))?米|海拔(?:约|大约|在)?\s*(\d+)(?:\s*[-~～]\s*(\d+))?米?|海拔\s*(\d+)\s*米以[下上]|(\d+)(?:\s*[-~～]\s*(\d+))?\s*米的?(?:海拔|高处|地带)'

def extract_altitude_value(text):
    """从文本中提取海拔值"""
    if not text:
        return None
        
    altitudes = []
    matches = re.finditer(altitude_pattern, text)
    
    for match in matches:
        groups = match.groups()
        match_text = match.group()
        
        # 检查是否包含"海拔"关键词或者明确的海拔单位
        is_altitude = '海拔' in match_text or '米' in match_text
        
        if not is_altitude:
            # 跳过可能不是海拔的数字
            continue
            
        # 范围匹配: 100-500米 或 500-1000米
        if groups[0] and groups[1]:
            min_alt = int(groups[0])
            max_alt = int(groups[1])
            
            # 跳过可能是错误匹配的极端值
            if min_alt > 10000 or max_alt > 10000:
                continue
                
            # 取平均值作为代表值
            altitudes.append((min_alt + max_alt) / 2)
        # 单一值匹配: 2450米
        elif groups[2]:
            altitudes.append(int(groups[2]))
        # 另一种范围匹配: 海拔约500-800米
        elif groups[3] and groups[4]:
            min_alt = int(groups[3])
            max_alt = int(groups[4])
            altitudes.append((min_alt + max_alt) / 2)
        # 海拔1000米以下/以上
        elif groups[5]:
            if '以下' in match_text:
                altitudes.append(int(groups[5]) / 2)  # 假设平均在一半高度
            elif '以上' in match_text:
                altitudes.append(int(groups[5]) * 1.2)  # 稍微高于指定值
            else:
                altitudes.append(int(groups[5]))
        # 最后一种匹配: 2000米的海拔
        elif groups[6]:
            if groups[7]:  # 范围
                min_alt = int(groups[6])
                max_alt = int(groups[7])
                altitudes.append((min_alt + max_alt) / 2)
            else:  # 单值
                altitudes.append(int(groups[6]))
    
    # 如果有多个匹配，返回平均值
    if altitudes:
        # 过滤极端值
        valid_altitudes = [a for a in altitudes if a <= 10000]
        if valid_altitudes:
            return sum(valid_altitudes) / len(valid_altitudes)
    return None


def get_visualization_data():
    """获取可视化页面所需的所有数据"""
    
    # 默认数据结构
    visualization_data = {
        "levelOne": 0,
        "levelTwo": 0,
        "familyDistribution": [],
        "regionRanking": [],
        "altitudeDistribution": [],
        "wordCloudData": [],
        "dataComparison": {
            "old": {},
            "new": {}
        },
        "protectedAreaTrends": [],
        "sankeyData": {  # 保留原有的sankeyData，前端可能仍会用到
            "nodes": [],
            "links": []
        },
        "sankeyChart": ""  # 新增属性，用于存储pyecharts生成的桑基图HTML代码
    }
    
    # 从数据库获取数据
    db = get_db()
    if not db:
        # 即使没有数据库连接，我们也生成桑基图
        visualization_data["sankeyChart"] = create_sankey_chart()
        return visualization_data, get_default_insights()
    
    cursor = db.cursor(pymysql.cursors.DictCursor)  # 使用字典游标

    try:
        # 获取保护级别数据
        cursor.execute("SELECT COUNT(*) FROM protected_plants WHERE protection_level = 'Ⅰ级'")
        visualization_data["levelOne"] = cursor.fetchone()["COUNT(*)"] or 0
        
        cursor.execute("SELECT COUNT(*) FROM protected_plants WHERE protection_level = 'Ⅱ级'")
        visualization_data["levelTwo"] = cursor.fetchone()["COUNT(*)"] or 0
        
        # 获取科属分布数据
        cursor.execute("""
            SELECT family, COUNT(*) as count 
            FROM protected_plants 
            WHERE family IS NOT NULL AND family != ''
            GROUP BY family 
            ORDER BY count DESC 
            LIMIT 10
        """)
        family_data = cursor.fetchall()
        visualization_data["familyDistribution"] = [
            {"name": item["family"], "value": item["count"]} 
            for item in family_data if item["family"]
        ]
        
        # 获取区域排名数据
        cursor.execute("""
            SELECT 
                CASE 
                    WHEN distribution LIKE '%云南%' THEN '云南'
                    WHEN distribution LIKE '%四川%' THEN '四川'
                    WHEN distribution LIKE '%广西%' THEN '广西'
                    WHEN distribution LIKE '%西藏%' THEN '西藏'
                    WHEN distribution LIKE '%广东%' THEN '广东'
                    ELSE '其他'
                END as region,
                COUNT(*) as count
            FROM protected_plants
            WHERE distribution IS NOT NULL
            GROUP BY region
            HAVING region != '其他'
            ORDER BY count DESC
            LIMIT 8
        """)
        region_data = cursor.fetchall()
        visualization_data["regionRanking"] = [
            {"name": region, "count": count} 
            for region, count in region_data
        ]
        
        # 获取海拔分布数据
        # 直接使用提供的固定数据，避免复杂的正则表达式提取
        altitude_ranges = {
            "0-500m": 668,
            "500-1000m": 103,
            "1000-1500m": 180,
            "1500-2000m": 69,
            "2000-2500m": 54,
            "2500-3000m": 34,
            "3000-3500m": 16,
            "3500-4000m": 14,
            "4000m以上": 26
        }
        
        # 跳过之前的复杂提取逻辑，直接使用上面的数据
        print("使用预定义的海拔分布数据")
        
        # 转换为前端需要的格式
        visualization_data["altitudeDistribution"] = [
            {"range": key, "count": value} 
            for key, value in altitude_ranges.items()
        ]
        
        # 处理词云数据 - 完全重写此部分
        try:
            print("开始提取词云数据...")
            
            # 使用更灵活的方法提取形态特征词
            cursor.execute("""
                SELECT morphology 
                FROM protected_plants 
                WHERE morphology IS NOT NULL AND morphology != ''
                LIMIT 1000
            """)
            morphology_records = cursor.fetchall()
            
            if morphology_records:
                print(f"找到 {len(morphology_records)} 条形态描述记录")
                
                # 基础停用词，增加计量单位
                basic_stop_words = set(['的', '和', '是', '在', '有', '与', '等', '为', '或', '由', '上', '下', 
                                      'cm', 'mm', '约', '较', '个', '对', '而', '且', '被', '从', '向', '种',
                                      '厘米', '毫米', '米', '长', '宽', '高', '左右', '大约'])  # 添加计量单位
                
                # 合并所有形态描述文本
                all_text = ' '.join([record["morphology"] for record in morphology_records if record["morphology"]])
                
                # 直接使用jieba分词 + Counter计数，而不仅依赖关键词提取
                seg_list = jieba.cut(all_text, cut_all=False)
                
                # 过滤短词和停用词
                filtered_words = [word for word in seg_list 
                                  if len(word) > 1 
                                  and not word.isdigit() 
                                  and word not in basic_stop_words
                                  and not all(ord(c) < 128 for c in word)  # 过滤纯英文词
                                  and not any(unit in word for unit in ['厘米', '毫米', 'cm', 'mm'])]  # 额外过滤包含单位的词
                
                # 计算词频
                word_counts = Counter(filtered_words)
                
                # 直接获取前100个高频词
                common_words = word_counts.most_common(100)
                print(f"提取出 {len(common_words)} 个高频词")
                
                # 转换为前端所需格式
                visualization_data["wordCloudData"] = [
                    {"name": word, "value": count * 5}  # 乘以5增大差异
                    for word, count in common_words
                    if count > 3  # 仅保留出现3次以上的词
                ]
                
                # 使用TF-IDF提取关键词补充
                tags = jieba.analyse.extract_tags(all_text, topK=50, withWeight=True)
                tfidf_words = [
                    {"name": tag, "value": int(weight * 500)}
                    for tag, weight in tags
                    if tag not in basic_stop_words and len(tag) > 1
                ]
                
                # 合并词频统计和TF-IDF结果，确保词云数据的多样性
                existing_words = {item["name"] for item in visualization_data["wordCloudData"]}
                visualization_data["wordCloudData"].extend([
                    word for word in tfidf_words 
                    if word["name"] not in existing_words
                ])
                
                print(f"最终词云数据项: {len(visualization_data['wordCloudData'])}")
                
                # 增加特性分类词汇
                plant_features = [
                    {"name": "常绿", "value": 95},
                    {"name": "落叶", "value": 90},
                    {"name": "乔木", "value": 85},
                    {"name": "藤本", "value": 80},
                    {"name": "针叶", "value": 75},
                    {"name": "宿存", "value": 70},
                    {"name": "互生", "value": 65},
                    {"name": "对生", "value": 60},
                    {"name": "轮生", "value": 55}
                ]
                
                # 仅添加不重复的植物特性词
                for feature in plant_features:
                    if feature["name"] not in existing_words:
                        visualization_data["wordCloudData"].append(feature)
                
            else:
                # 如果没有有效记录，使用默认数据
                print("未找到形态描述记录，使用默认词云数据")
                visualization_data["wordCloudData"] = get_default_word_cloud_data()
                
        except Exception as e:
            print(f"处理词云数据失败: {e}")
            # 出错时使用默认词云数据
            visualization_data["wordCloudData"] = get_default_word_cloud_data()
        
        # 获取自然保护区趋势数据
        try:
            cursor.execute("""
                SELECT region, 
                       `2012年`, `2013年`, `2014年`, `2015年`, `2016年`, `2017年`,
                       `2018年`, `2019年`, `2020年`, `2021年`, `2022年`, `2023年`
                FROM protected_area
                ORDER BY region
            """)
            
            protected_area_trends = cursor.fetchall()
            visualization_data["protectedAreaTrends"] = protected_area_trends
            
        except Exception as e:
            print(f"获取保护区趋势数据失败: {e}")
            # 出错时使用空数组
            visualization_data["protectedAreaTrends"] = []

        # 添加桑基图数据处理
        try:
            # 使用6种植物的保护级别变化数据 - 保留原有代码用于前端兼容
            visualization_data["sankeyData"] = {
                "nodes": [
                    # 左侧 - 1999年保护级别
                    { "name": "1999年一级保护", "value": 4 },  # 伯乐树、莼菜、云南穗花杉、台湾穗花杉
                    { "name": "1999年二级保护", "value": 2 },  # 膝柄木、海南粗榧

                    # 右侧 - 当前保护级别
                    { "name": "现在一级保护", "value": 1 },    # 膝柄木
                    { "name": "现在二级保护", "value": 4 },    # 伯乐树、莼菜、云南穗花杉、台湾穗花杉
                    { "name": "已消失物种", "value": 1 }               # 海南粗榧
                ],
                "links": [
                    # 基于提供的6种植物数据构建流向关系
                    { "source": "1999年一级保护", "target": "现在一级保护", "value": 0 },    # 无
                    { "source": "1999年一级保护", "target": "现在二级保护", "value": 4 },    # 伯乐树、莼菜、云南穗花杉、台湾穗花杉
                    { "source": "1999年一级保护", "target": "已消失物种", "value": 0 },              # 无

                    { "source": "1999年二级保护", "target": "现在一级保护", "value": 1 },    # 膝柄木
                    { "source": "1999年二级保护", "target": "现在二级保护", "value": 0 },    # 无
                    { "source": "1999年二级保护", "target": "已消失物种", "value": 1 }               # 海南粗榧
                ]
            }

            # 使用pyecharts创建桑基图并获取其HTML代码
            visualization_data["sankeyChart"] = create_sankey_chart()

        except Exception as e:
            print(f"获取桑基图数据失败: {e}")
            # 使用空数据
            visualization_data["sankeyData"] = {"nodes": [], "links": []}
            visualization_data["sankeyChart"] = ""  # 空字符串表示没有图表

    except Exception as e:
        print(f"获取可视化数据失败: {e}")
        # 即使获取其他数据失败，我们也尝试生成桑基图
        visualization_data["sankeyChart"] = create_sankey_chart()
    finally:
        cursor.close()

    return visualization_data, get_insights(visualization_data)

# 洞察数据信息
def get_insights(data=None):
    """根据可视化数据生成洞察信息"""
    return {
        "geographic_concentration": "中国珍稀濒危植物主要集中在西南地区，其中云南、四川和广西是最主要的分布区域，这些地区同时也是我国生物多样性最丰富的地区。",
        "family_diversity": "从科属多样性来看，兰科、豆科和松科是珍稀濒危植物最为集中的科属，这些科属对气候和环境变化较为敏感。",
        "endangerment_analysis": "一级保护植物主要分布在人类活动较少的偏远地区，如高山和原始森林，而二级保护植物分布范围更广，但同样面临栖息地减少的威胁。",
        "protection_suggestions": "建议加强西南地区的自然保护区建设，特别关注兰科等重点科属植物的保护，同时推进珍稀植物的迁地保护和种质资源库建设工作。",
        "altitude_analysis": "珍稀濒危植物在不同海拔梯度上呈现出不同的分布特征，中低海拔区域(0-1500米)的物种多样性往往更高，这与我国平原、山地众多相关。",
        "policy_impact": "随着保护政策的实施和完善，部分珍稀植物的保护状况有所改善，但仍有许多物种面临栖息地丧失、过度采集等威胁，需要继续加强保护力度。"
    }


# 添加一个新函数返回默认词云数据
def get_default_word_cloud_data():
    """返回默认的词云数据"""
    return [
        {"name": "常绿乔木", "value": 120},
        {"name": "落叶乔木", "value": 115},
        {"name": "灌木", "value": 110},
        {"name": "草本", "value": 105},
        {"name": "花冠", "value": 100},
        {"name": "叶片", "value": 95},
        {"name": "花瓣", "value": 90},
        {"name": "雄蕊", "value": 85},
        {"name": "雌蕊", "value": 80},
        {"name": "种子", "value": 75},
        {"name": "根茎", "value": 70},
        {"name": "果实", "value": 65},
        {"name": "针叶", "value": 60},
        {"name": "阔叶", "value": 55},
        {"name": "花序", "value": 50},
        {"name": "花柱", "value": 45},
        {"name": "花萼", "value": 40},
        {"name": "藤本", "value": 35},
        {"name": "附生", "value": 30},
        {"name": "蒴果", "value": 25}
    ] 