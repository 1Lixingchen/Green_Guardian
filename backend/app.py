from flask import Flask, jsonify, request, render_template, redirect, url_for
from flask_cors import CORS
import pymysql.cursors
from db import get_db, close_db
import re
from visualization import get_visualization_data
from openai import OpenAI

app = Flask(__name__, 
    static_folder='../static',
    template_folder='../templates')
CORS(app)  # 启用跨域请求支持

# 注册数据库关闭函数
app.teardown_appcontext(close_db)

# 在app初始化后添加以下代码
app.jinja_env.globals.update(max=max, min=min)

# 为测试提供示例图片
sample_images = [
    '/static/images/plant1.jpg',
    '/static/images/plant2.jpg',
    '/static/images/plant3.jpg',
    '/static/images/plant4.jpg',
    '/static/images/plant5.jpg',
    '/static/images/plant4.jpg',
]

# 提取海拔数据的逻辑修改
altitude_pattern = r'(?:\（|\()?\s*(\d+)(?:\s*[-~～至]\s*|\s*[~～]\s*)(\d+)(?:\s*[-~～至]\s*\d+)?(?:\s*\）|\))?米|(?:\（|\()?(\d+)(?:\s*[-~～至]\s*)?(?:\s*\）|\))?米|海拔(?:约|大约|在)?\s*(\d+)(?:\s*[-~～]\s*(\d+))?米?|海拔\s*(\d+)\s*米以[下上]|(\d+)(?:\s*[-~～]\s*(\d+))?\s*米的?(?:海拔|高处|地带)'

# 添加函数来处理复杂的海拔数据
def extract_altitude_value(text):
    altitudes = []
    matches = re.finditer(altitude_pattern, text)

    for match in matches:
        groups = match.groups()
        # 范围匹配: 100-700米 或 (800-)1000-1500米
        if groups[0] and groups[1]:
            min_alt = int(groups[0])
            max_alt = int(groups[1])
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
            if '以下' in match.group():
                altitudes.append(int(groups[5]) / 2)  # 假设平均在一半高度
            elif '以上' in match.group():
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
        return sum(altitudes) / len(altitudes)
    return None

# 首页路由
@app.route('/')
def index():
    # 获取首页所需数据
    db = get_db()
    if db:
        cursor = db.cursor(pymysql.cursors.DictCursor)
        try:
            # 尝试获取数据，如果表不存在则使用默认值
            try:
                cursor.execute('SELECT COUNT(*) as count FROM protected_plants')
                total_plants = cursor.fetchone()['count']
            except:
                total_plants = 356
                
            try:
                cursor.execute("SELECT COUNT(*) as count FROM protected_plants WHERE protection_level = 'Ⅰ级'")
                level_one_count = cursor.fetchone()['count']
            except:
                level_one_count = 67
                
            try:
                cursor.execute("SELECT COUNT(*) as count FROM protected_plants WHERE protection_level = 'Ⅱ级'")
                level_two_count = cursor.fetchone()['count']
            except:
                level_two_count = 289
                
            try:
                cursor.execute('SELECT COUNT(DISTINCT family) as count FROM protected_plants')
                family_count = cursor.fetchone()['count']
            except:
                family_count = 42
                
            # 尝试获取精选植物，如果失败则使用空列表
            try:
                cursor.execute(
                    'SELECT id, chinese_name, latin_name, family, protection_level, photo FROM protected_plants ORDER BY RAND() LIMIT 6'
                )
                featured_plants = cursor.fetchall()
                
                # 处理图片路径
                for i, plant in enumerate(featured_plants[:6]):
                    # 如果photo字段不是完整URL，添加前缀
                    if plant.get('photo') and not plant['photo'].startswith(('http://', 'https://')):
                        # 如果是相对路径，转换为绝对路径
                        if plant['photo'].startswith('/'):
                            plant['photo'] = request.url_root.rstrip('/') + plant['photo']
                        else:
                            plant['photo'] = url_for('static', filename='images/' + plant['photo'])
                    # 使用样本图片覆盖数据库中的图片地址
                    # plant['photo'] = sample_images[i % len(sample_images)]
            except Exception as e:
                print(f"获取植物数据失败: {e}")
                featured_plants = []
        except Exception as e:
            print(f"获取数据失败: {e}")
            total_plants = 356
            level_one_count = 67
            level_two_count = 289
            family_count = 42
            featured_plants = []
        finally:
            cursor.close()
    else:
        # 数据库连接失败时的默认值
        total_plants = 356
        level_one_count = 67
        level_two_count = 289
        family_count = 42
        featured_plants = []
    
    return render_template(
        'index.html',
        total_plants=total_plants,
        level_one_count=level_one_count,
        level_two_count=level_two_count,
        family_count=family_count,
        featured_plants=featured_plants
    )

# 植物目录路由
@app.route('/plants')
def plants():
    # 获取查询参数
    page = int(request.args.get('page', 1))
    search_term = request.args.get('search', '')
    level = request.args.get('level', '')
    family = request.args.get('family', '')
    
    page_size = 15  # 每页显示的记录数
    
    # 默认值
    plants_data = []
    total_plants = 0
    families = []
    
    # 尝试从数据库获取数据
    db = get_db()
    if db:
        cursor = db.cursor(pymysql.cursors.DictCursor)
        try:
            # 构建查询条件
            conditions = []
            params = []
            
            if search_term:
                conditions.append("(chinese_name LIKE %s OR latin_name LIKE %s OR family LIKE %s)")
                search_param = f"%{search_term}%"
                params.extend([search_param, search_param, search_param])
                
            if level:
                conditions.append("protection_level = %s")
                params.append(level)
                
            if family:
                conditions.append("family = %s")
                params.append(family)
                
            where_clause = " AND ".join(conditions) if conditions else "1=1"
            
            # 获取总记录数
            count_query = f"SELECT COUNT(*) as count FROM protected_plants WHERE {where_clause}"
            cursor.execute(count_query, params)
            total_plants = cursor.fetchone()['count']
            
            # 计算分页
            total_pages = (total_plants + page_size - 1) // page_size
            page = min(max(page, 1), total_pages if total_pages > 0 else 1)
            offset = (page - 1) * page_size
            
            # 获取当前页的记录
            plants_query = f"""
                SELECT id, chinese_name, latin_name, family, protection_level, distribution, photo 
                FROM protected_plants 
                WHERE {where_clause} 
                ORDER BY protection_level ASC, chinese_name ASC 
                LIMIT %s OFFSET %s
            """
            cursor.execute(plants_query, params + [page_size, offset])
            plants_data = cursor.fetchall()
            
            # 处理图片路径
            for plant in plants_data:
                if plant.get('photo') and not plant['photo'].startswith(('http://', 'https://')):
                    # 如果是相对路径，转换为绝对路径
                    if plant['photo'].startswith('/'):
                        plant['photo'] = request.url_root.rstrip('/') + plant['photo']
                    else:
                        plant['photo'] = url_for('static', filename='images/' + plant['photo'])
            
            # 获取所有科属用于筛选
            cursor.execute("SELECT DISTINCT family FROM protected_plants ORDER BY family")
            families = [row['family'] for row in cursor.fetchall()]
            
        except Exception as e:
            print(f"获取植物数据失败: {e}")
        finally:
            cursor.close()
    
    # 计算分页导航范围
    page_display_count = 5
    half_display = page_display_count // 2
    page_start = max(1, page - half_display)
    page_end = min(page_start + page_display_count, total_pages + 1)
    if page_end - page_start < page_display_count and page_start > 1:
        page_start = max(1, page_end - page_display_count)
    
    # 构建不包含page参数的args字典，用于分页链接
    args_without_page = {}
    if search_term:
        args_without_page['search'] = search_term
    if level:
        args_without_page['level'] = level
    if family:
        args_without_page['family'] = family
    
    return render_template(
        'plants.html',
        plants=plants_data,
        total_plants=total_plants,
        page=page,
        total_pages=total_pages,
        page_start=page_start,
        page_end=page_end,
        args_without_page=args_without_page,
        families=families,
        search_term=search_term,
        level=level,
        family=family
    )

# 植物详情页路由
@app.route('/plant/<int:plant_id>')
def plant_detail(plant_id):
    # 默认空数据
    plant = {}
    plant_images = []
    related_plants = []
    plant_distribution = {"regions": []}
    
    # 尝试从数据库获取数据
    db = get_db()
    if db:
        cursor = db.cursor(pymysql.cursors.DictCursor)
        try:
            # 尝试获取植物信息，使用photo字段而非image_url
            try:
                cursor.execute("SELECT * FROM protected_plants WHERE id = %s", (plant_id,))
                result = cursor.fetchone()
                if result:
                    plant = result
                    
                    # 处理图片路径
                    if plant.get('photo') and not plant['photo'].startswith(('http://', 'https://')):
                        # 如果是相对路径，转换为绝对路径
                        if plant['photo'].startswith('/'):
                            plant['photo'] = request.url_root.rstrip('/') + plant['photo']
                        else:
                            plant['photo'] = url_for('static', filename='images/' + plant['photo'])
                else:
                    # 提供示例数据
                    plant = {
                        "id": plant_id,
                        "chinese_name": "示例植物",
                        "latin_name": "Exemplum plantarum",
                        "family": "示例科",
                        "protection_level": "Ⅰ级",
                        "morphology": "这是一个示例植物的形态特征描述...",
                        "habitat": "这是一个示例植物的生长环境描述...",
                        "distribution": "主要分布于中国南方地区...",
                        "photo": url_for('static', filename='images/plant-placeholder.jpg')
                    }
            except Exception as e:
                print(f"获取植物信息失败: {e}")
                plant = {
                    "id": plant_id,
                    "chinese_name": "示例植物",
                    "latin_name": "Exemplum plantarum",
                    "family": "示例科",
                    "protection_level": "Ⅰ级",
                    "morphology": "这是一个示例植物的形态特征描述...",
                    "habitat": "这是一个示例植物的生长环境描述...",
                    "distribution": "主要分布于中国南方地区...",
                    "photo": url_for('static', filename='images/plant-placeholder.jpg')
                }
                
            # 查询相关植物
            try:
                cursor.execute(
                    """SELECT id, chinese_name, latin_name, family, protection_level, photo
                       FROM protected_plants
                       WHERE family = %s AND id != %s
                       LIMIT 4""",
                    (plant.get('family', ''), plant_id)
                )
                related_plants = cursor.fetchall()
                
                # 处理相关植物的图片路径
                for related in related_plants:
                    if related.get('photo') and not related['photo'].startswith(('http://', 'https://')):
                        if related['photo'].startswith('/'):
                            related['photo'] = request.url_root.rstrip('/') + related['photo']
                        else:
                            related['photo'] = url_for('static', filename='images/' + related['photo'])
            except Exception as e:
                print(f"获取相关植物失败: {e}")
                
            # 提供示例分布数据
            plant_distribution = {
                "regions": [
                    {"name": "云南", "count": 1},
                    {"name": "四川", "count": 1},
                    {"name": "湖北", "count": 1}
                ]
            }
        except Exception as e:
            print(f"获取数据失败: {e}")
        finally:
            cursor.close()
    
    return render_template(
        'plant_detail.html',
        plant=plant,
        plant_images=plant_images,
        related_plants=related_plants,
        plant_distribution=plant_distribution
    )

# 数据可视化路由
@app.route('/visualization')
def visualization():
    # 从可视化模块获取数据
    visualization_data, insights = get_visualization_data()
    
    return render_template(
        'visualization.html',
        visualization_data=visualization_data,
        insights=insights
    )

# 分布地图路由
@app.route('/map')
def map():
    # 提供基本统计数据
    total_plants = 0
    level_one_count = 0
    level_two_count = 0
    families = []
    hotspot_regions = []
    
    # 尝试从数据库获取基本统计数据
    db = get_db()
    if db:
        cursor = db.cursor(pymysql.cursors.DictCursor)
        try:
            # 获取全国统计数据
            cursor.execute('SELECT COUNT(*) as count FROM protected_plants')
            total_plants = cursor.fetchone()['count']
            
            cursor.execute("SELECT COUNT(*) as count FROM protected_plants WHERE protection_level = 'Ⅰ级'")
            level_one_count = cursor.fetchone()['count']
            
            cursor.execute("SELECT COUNT(*) as count FROM protected_plants WHERE protection_level = 'Ⅱ级'")
            level_two_count = cursor.fetchone()['count']
            
            # 获取科属列表
            cursor.execute("SELECT DISTINCT family FROM protected_plants WHERE family != '' ORDER BY family")
            families_result = cursor.fetchall()
            families = [f['family'] for f in families_result if 'family' in f]
            
            # 获取热点地区信息 - 根据植物分布统计
            # 预先定义省份列表和代码映射
            provinces = [
                '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', 
                '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', 
                '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州', 
                '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆', '台湾'
            ]
            
            province_code_map = {
                '北京': '11', '天津': '12', '河北': '13', '山西': '14', '内蒙古': '15', 
                '辽宁': '21', '吉林': '22', '黑龙江': '23', '上海': '31', '江苏': '32', 
                '浙江': '33', '安徽': '34', '福建': '35', '江西': '36', '山东': '37', 
                '河南': '41', '湖北': '42', '湖南': '43', '广东': '44', '广西': '45', 
                '海南': '46', '重庆': '50', '四川': '51', '贵州': '52', '云南': '53', 
                '西藏': '54', '陕西': '61', '甘肃': '62', '青海': '63', '宁夏': '64', 
                '新疆': '65', '台湾': '71'
            }
            
            # 初始化省份统计数据
            province_stats = {}
            for province in provinces:
                province_stats[province] = {
                    'plant_count': 0,
                    'endemic_count': 0
                }
            
            # 遍历所有植物的分布信息
            cursor.execute('SELECT id, chinese_name, distribution FROM protected_plants')
            plants = cursor.fetchall()
            
            for plant in plants:
                distribution = plant.get('distribution', '')
                if not distribution:
                    continue
                
                # 解析分布的省份
                plant_provinces = []
                for province in provinces:
                    if province in distribution:
                        province_stats[province]['plant_count'] += 1
                        plant_provinces.append(province)
                
                # 如果只分布在一个省，增加特有种计数
                if len(plant_provinces) == 1:
                    province_stats[plant_provinces[0]]['endemic_count'] += 1
            
            # 提取前5个热点地区
            sorted_provinces = sorted(provinces, key=lambda p: province_stats[p]['plant_count'], reverse=True)
            top_provinces = sorted_provinces[:5]
            
            # 构建热点地区数据
            hotspot_regions = []
            descriptions = {
                '云南': '云南是中国珍稀濒危植物的重要分布区，生物多样性非常丰富，地形多样的山地和河谷为不同植物提供了丰富的生态位。',
                '四川': '四川的高山峡谷和盆地地形为珍稀植物提供了多样的生境，尤其是川西高原地区是多种特有植物的生长地。',
                '广西': '广西喀斯特地貌发育完整，形成了独特的生态环境，是中国南方珍稀植物的重要分布区域。',
                '西藏': '西藏高原特殊的气候环境孕育了许多适应高海拔的珍稀植物，是研究植物适应性进化的重要地区。',
                '广东': '广东南部的热带和亚热带森林是众多珍稀植物的栖息地，濒临南海的地理位置造就了独特的海岸植被。',
                '湖北': '湖北的神农架地区是第四纪冰川遗留下的物种避难所，保存了大量古老的珍稀植物种类。',
                '浙江': '浙江的天目山等地保存了大量的珍稀植物，是中国东部重要的生物多样性保护区。',
                '贵州': '贵州的喀斯特地貌和高原山地为众多特有植物提供了独特的生境，是我国西南地区生物多样性热点地区之一。'
            }
            
            for province in top_provinces:
                if province in province_code_map:
                    desc = descriptions.get(province, f'{province}是中国珍稀濒危植物的重要分布区域之一，值得进一步研究和保护。')
                    hotspot_regions.append({
                        'name': province,
                        'code': province_code_map[province],
                        'plant_count': province_stats[province]['plant_count'],
                        'endemic_count': province_stats[province]['endemic_count'],
                        'description': desc
                    })
            
        except Exception as e:
            print(f"获取基本统计数据失败: {e}")
        finally:
            cursor.close()
    
    return render_template(
        'map.html',
        total_plants=total_plants,
        level_one_count=level_one_count,
        level_two_count=level_two_count,
        families=families,
        hotspot_regions=hotspot_regions
    )

# 关于平台路由
@app.route('/about')
def about():
    return render_template('about.html')

# 植物智能问答路由
@app.route('/ai_qa')
def ai_qa():
    return render_template('ai.html')

# API: 获取植物列表
@app.route('/api/plants', methods=['GET'])
def get_plants():
    db = get_db()
    if not db:
        return jsonify({"error": "数据库连接失败"}), 500
    
    # 分页和筛选参数
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    search = request.args.get('search', '')
    protection_level = request.args.get('level', '')
    family = request.args.get('family', '')
    
    offset = (page - 1) * per_page
    
    cursor = db.cursor(pymysql.cursors.DictCursor)
    try:
        # 构建查询条件
        conditions = []
        params = []
        
        if search:
            conditions.append("(chinese_name LIKE %s OR latin_name LIKE %s)")
            params.extend(['%' + search + '%', '%' + search + '%'])
        
        if protection_level:
            conditions.append("protection_level = %s")
            params.append(protection_level)
            
        if family:
            conditions.append("family = %s")
            params.append(family)
            
        where_clause = " WHERE " + " AND ".join(conditions) if conditions else ""
        
        # 查询总数
        count_sql = f"SELECT COUNT(*) as count FROM protected_plants {where_clause}"
        cursor.execute(count_sql, params)
        total = cursor.fetchone()['count']
        
        # 查询数据
        sql = f"""
            SELECT id, chinese_name, latin_name, family, protection_level, distribution
            FROM protected_plants
            {where_clause}
            ORDER BY id
            LIMIT %s OFFSET %s
        """
        cursor.execute(sql, params + [per_page, offset])
        plants = cursor.fetchall()
        
        return jsonify({
            "plants": plants,
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": (total + per_page - 1) // per_page
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()

# API: 获取植物详情
@app.route('/api/plant/<int:plant_id>', methods=['GET'])
def get_plant_detail(plant_id):
    db = get_db()
    if not db:
        return jsonify({"error": "数据库连接失败"}), 500
    
    cursor = db.cursor(pymysql.cursors.DictCursor)
    try:
        # 查询植物基本信息
        cursor.execute("SELECT * FROM protected_plants WHERE id = %s", (plant_id,))
        plant = cursor.fetchone()
        
        if not plant:
            return jsonify({"error": "植物不存在"}), 404
            
        # 查询植物图片
        cursor.execute(
            "SELECT id, url, description FROM plant_images WHERE plant_id = %s",
            (plant_id,)
        )
        images = cursor.fetchall()
        
        # 查询相关植物（同科属的其他植物）
        cursor.execute(
            """SELECT id, chinese_name, latin_name, family, protection_level
               FROM protected_plants
               WHERE family = %s AND id != %s
               LIMIT 4""",
            (plant['family'], plant_id)
        )
        related_plants = cursor.fetchall()
        
        # 组合结果
        result = {
            "plant": plant,
            "images": images,
            "related_plants": related_plants
        }
        
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()

# API: 获取统计数据
@app.route('/api/statistics', methods=['GET'])
def get_statistics():
    db = get_db()
    if not db:
        return jsonify({"error": "数据库连接失败"}), 500
    
    cursor = db.cursor(pymysql.cursors.DictCursor)
    try:
        # 总植物数量
        cursor.execute("SELECT COUNT(*) as count FROM protected_plants")
        total_plants = cursor.fetchone()['count']
        
        # 一级保护植物数量
        cursor.execute("SELECT COUNT(*) as count FROM protected_plants WHERE protection_level = 'Ⅰ级'")
        level_one_count = cursor.fetchone()['count']
        
        # 二级保护植物数量
        cursor.execute("SELECT COUNT(*) as count FROM protected_plants WHERE protection_level = 'Ⅱ级'")
        level_two_count = cursor.fetchone()['count']
        
        # 科属数量
        cursor.execute("SELECT COUNT(DISTINCT family) as count FROM protected_plants")
        family_count = cursor.fetchone()['count']
        
        # 科属分布
        cursor.execute(
            """SELECT family, COUNT(*) as count
               FROM protected_plants
               GROUP BY family
               ORDER BY count DESC
               LIMIT 10"""
        )
        family_distribution = cursor.fetchall()
        
        return jsonify({
            "total_plants": total_plants,
            "level_one_count": level_one_count,
            "level_two_count": level_two_count,
            "family_count": family_count,
            "family_distribution": family_distribution
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()

# API: 获取地理分布数据
@app.route('/api/distribution', methods=['GET'])
def get_distribution():
    db = get_db()
    if not db:
        return jsonify({"error": "数据库连接失败"}), 500
    
    cursor = db.cursor(pymysql.cursors.DictCursor)
    try:
        # 这里只返回一些基本数据
        # 实际应用中应该解析distribution字段，提取不同省份的数据
        
        distribution_data = [
            {"name": "云南", "value": 187},
            {"name": "四川", "value": 156},
            {"name": "广西", "value": 112},
            {"name": "西藏", "value": 98},
            {"name": "广东", "value": 78},
            {"name": "贵州", "value": 75},
            {"name": "湖南", "value": 65},
            {"name": "湖北", "value": 58},
            {"name": "江西", "value": 45},
            {"name": "浙江", "value": 42}
        ]
        
        return jsonify(distribution_data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()

# API: 获取科属列表
@app.route('/api/families', methods=['GET'])
def get_families():
    db = get_db()
    if not db:
        return jsonify({"error": "数据库连接失败"}), 500
    
    cursor = db.cursor(pymysql.cursors.DictCursor)
    try:
        cursor.execute("SELECT DISTINCT family FROM protected_plants WHERE family != '' ORDER BY family")
        families = cursor.fetchall()
        return jsonify([f['family'] for f in families])
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()

# API: 提交反馈
@app.route('/api/feedback', methods=['POST'])
def submit_feedback():
    db = get_db()
    if not db:
        return jsonify({"error": "数据库连接失败"}), 500
    
    data = request.json
    name = data.get('name', '')
    email = data.get('email', '')
    message = data.get('message', '')
    
    if not message:
        return jsonify({"error": "留言内容不能为空"}), 400
    
    cursor = db.cursor()
    try:
        cursor.execute(
            "INSERT INTO feedback (name, email, message) VALUES (%s, %s, %s)",
            (name, email, message)
        )
        db.commit()
        return jsonify({"success": True, "message": "反馈提交成功"})
    except Exception as e:
        db.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cursor.close()

# 404错误处理
@app.errorhandler(404)
def page_not_found(e):
    return render_template('404.html'), 404

# 500错误处理
@app.errorhandler(500)
def internal_server_error(e):
    return render_template('500.html'), 500

# 地图数据API端点
@app.route('/api/map-data')
def map_data_api():
    # 提供默认空数据
    map_data = {'provinces': []}
    
    # 尝试从数据库获取数据
    db = get_db()
    if db:
        cursor = db.cursor(pymysql.cursors.DictCursor)
        try:
            # 解析分布数据，按省份统计
            provinces = ['北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', 
                        '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', 
                        '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州', 
                        '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆', '台湾',
                        '香港', '澳门']
            
            # 创建省份数据字典
            province_data = {}
            for province in provinces:
                province_data[province] = {
                    'name': province,
                    'totalCount': 0,
                    'levelOneCount': 0,
                    'levelTwoCount': 0,
                    'endemicPlants': [],
                    'familyData': {},
                    'representativePlants': []  # 添加代表性植物列表，用于显示图片
                }
            
            # 查询所有植物，包含图片
            cursor.execute('SELECT id, chinese_name, latin_name, family, protection_level, distribution, photo FROM protected_plants')
            plants = cursor.fetchall()
            
            # 解析每个植物的分布信息并统计
            for plant in plants:
                if not plant['distribution']:
                    continue
                    
                plant_level = plant['protection_level']
                plant_family = plant['family'] or '未分类'
                distribution_text = plant['distribution']
                
                # 处理植物图片URL
                photo_url = plant.get('photo', '')
                if photo_url and not photo_url.startswith(('http://', 'https://')):
                    if photo_url.startswith('/'):
                        photo_url = request.url_root.rstrip('/') + photo_url
                
                # 简单的分布文本解析
                for province in provinces:
                    if province in distribution_text:
                        # 该植物分布在这个省份
                        province_data[province]['totalCount'] += 1
                        
                        # 按保护级别统计
                        if plant_level == 'Ⅰ级':
                            province_data[province]['levelOneCount'] += 1
                        elif plant_level == 'Ⅱ级':
                            province_data[province]['levelTwoCount'] += 1
                            
                        # 按科属统计
                        if plant_family not in province_data[province]['familyData']:
                            province_data[province]['familyData'][plant_family] = 0
                        province_data[province]['familyData'][plant_family] += 1
                        
                        # 判断是否为特有种（仅在一个省分布的视为特有种，简化处理）
                        is_endemic = True
                        for other_province in provinces:
                            if other_province != province and other_province in distribution_text:
                                is_endemic = False
                                break
                                
                        if is_endemic and len(province_data[province]['endemicPlants']) < 10:
                            province_data[province]['endemicPlants'].append({
                                'id': plant['id'],
                                'name': plant['chinese_name'],
                                'latinName': plant['latin_name'],
                                'level': plant['protection_level']
                            })
                        
                        # 收集代表性植物图片信息（限制每个省最多显示4个植物）
                        if len(province_data[province]['representativePlants']) < 4:
                            plant_info = {
                                'id': plant['id'],
                                'name': plant['chinese_name'],
                                'photo': photo_url,
                                'level': plant['protection_level']
                            }
                            # 避免重复添加
                            if plant_info not in province_data[province]['representativePlants']:
                                province_data[province]['representativePlants'].append(plant_info)
            
            # 转换为地图所需格式
            map_data['provinces'] = [
                {
                    'name': data['name'],
                    'code': idx,
                    'totalCount': data['totalCount'],
                    'levelOneCount': data['levelOneCount'],
                    'levelTwoCount': data['levelTwoCount'],
                    'endemicPlants': data['endemicPlants'],
                    'familyData': data['familyData'],
                    'representativePlants': data['representativePlants']
                } for idx, (_, data) in enumerate(province_data.items())
            ]
            
        except Exception as e:
            print(f"获取地图数据失败: {e}")
        finally:
            cursor.close()
    
    # 返回JSON数据
    return jsonify(map_data)

# 植物智能问答API
@app.route('/api/ai_qa', methods=['POST'])
def plant_ai_qa():
    try:
        data = request.json
        message = data.get('message', '')
        history = data.get('history', [])
        
        print("收到植物智能问答请求:", message)
        
        # 构建消息历史
        messages = [
            {"role": "system", "content": "你是一个专业的珍稀濒危植物专家，擅长回答有关中国珍稀濒危植物的知识、分布、保护等问题。你会提供详细、准确的信息，并使用中文回答。"}
        ]
        
        # 添加聊天历史，确保数据格式正确
        for chat in history:
            if 'sender' in chat and 'text' in chat:
                role = "assistant" if chat['sender'] == 'ai' else "user"
                messages.append({"role": role, "content": chat['text']})
        
        # 添加最新消息
        if message and (not history or history[-1].get('text') != message):
            messages.append({"role": "user", "content": message})
        
        print("发送到AI的消息:", messages)
        
        # 调用 AI API
        client = OpenAI(
            api_key="sk-j3aFeA0iurYI0657EMXjWVcjS1uQHKvyVcOWbuEfnDP0zYYV",  
            base_url="https://api.moonshot.cn/v1",
        )
        
        completion = client.chat.completions.create(
            model="moonshot-v1-8k",
            messages=messages,
            temperature=0.5,
        )
        
        # 获取回复
        ai_response = completion.choices[0].message.content
        print("AI回复:", ai_response[:100] + "..." if len(ai_response) > 100 else ai_response)
        
        return jsonify({"response": ai_response})
        
    except Exception as e:
        import traceback
        print("处理AI问答请求时出错:", str(e))
        print(traceback.format_exc())
        # 返回格式化的错误消息
        return jsonify({"response": f"抱歉，我暂时无法回答您的问题。错误信息: {str(e)}"}), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=3001, debug=True) 