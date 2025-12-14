document.addEventListener('DOMContentLoaded', function() {
    // 标签切换功能
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');
    
    if (tabButtons.length > 0) {
        tabButtons.forEach(button => {
            button.addEventListener('click', function() {
                // 移除所有活动标签的active类
                tabButtons.forEach(btn => btn.classList.remove('active'));
                tabPanes.forEach(pane => pane.classList.remove('active'));
                
                // 设置当前点击的标签为活动状态
                this.classList.add('active');
                
                // 显示对应的内容
                const tabId = this.getAttribute('data-tab');
                document.getElementById(tabId).classList.add('active');
            });
        });
    }
    
    // 图片切换功能
    window.changeMainImage = function(imageUrl) {
        const mainImage = document.getElementById('main-plant-image');
        if (mainImage) {
            mainImage.src = imageUrl;
            
            // 添加图片加载错误处理
            mainImage.onerror = function() {
                this.src = '/static/images/plant-placeholder.jpg';
                console.log('图片加载失败:', imageUrl);
            };
        }
    };
    
    // 为所有图片添加加载错误处理
    document.querySelectorAll('img').forEach(img => {
        img.addEventListener('error', function() {
            this.src = '/static/images/plant-placeholder.jpg';
        });
    });
    
    // 初始化分布地图
    const initDistributionMap = () => {
        const mapDom = document.getElementById('plant-distribution-map');
        if (!mapDom) return;
        
        // 获取分布文本
        const distributionText = document.querySelector('.distribution-text p');
        if (!distributionText) {
            mapDom.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-muted);"><p>暂无地理分布数据</p></div>';
            return;
        }
        
        const text = distributionText.textContent || '';
        
        // 定义所有可能的省份，包括多种常见称呼
        const provinceMappings = {
            '北京': '北京',
            '天津': '天津',
            '河北': '河北',
            '山西': '山西',
            '内蒙': '内蒙古', '内蒙古': '内蒙古',
            '辽宁': '辽宁',
            '吉林': '吉林',
            '黑龙江': '黑龙江',
            '上海': '上海',
            '江苏': '江苏',
            '浙江': '浙江',
            '安徽': '安徽',
            '福建': '福建',
            '江西': '江西',
            '山东': '山东',
            '河南': '河南',
            '湖北': '湖北',
            '湖南': '湖南',
            '广东': '广东',
            '广西': '广西',
            '海南': '海南',
            '重庆': '重庆',
            '四川': '四川',
            '贵州': '贵州',
            '云南': '云南',
            '西藏': '西藏', '藏': '西藏',
            '陕西': '陕西',
            '甘肃': '甘肃',
            '青海': '青海',
            '宁夏': '宁夏',
            '新疆': '新疆',
            '台湾': '台湾'
        };
        
        // 提取文本中提到的省份
        const foundProvinces = [];
        for (const [key, value] of Object.entries(provinceMappings)) {
            if (text.includes(key)) {
                // 避免重复
                if (!foundProvinces.includes(value)) {
                    foundProvinces.push(value);
                }
            }
        }
        
        // 如果没有找到任何省份
        if (foundProvinces.length === 0) {
            mapDom.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--text-muted);"><p>无法从文本中识别分布区域</p></div>';
            return;
        }
        
        // 初始化地图
        const chart = echarts.init(mapDom);
        
        // 为找到的省份创建地图数据
        const mapData = foundProvinces.map(province => ({
            name: province,
            value: 1,
            itemStyle: {
                areaColor: '#4caf50',
                emphasis: {
                    areaColor: '#2e7d32'
                }
            }
        }));
        
        // 地图配置
        const option = {
            title: {
                text: `分布区域 (${foundProvinces.length} 个省份)`,
                left: 'center',
                textStyle: {
                    color: '#333',
                    fontSize: 14
                }
            },
            tooltip: {
                trigger: 'item',
                formatter: '{b}<br/>分布状态：有分布'
            },
            series: [
                {
                    name: '分布区域',
                    type: 'map',
                    map: 'china',
                    roam: true,
                    zoom: 1.2,
                    scaleLimit: {
                        min: 1,
                        max: 3
                    },
                    emphasis: {
                        label: {
                            show: true,
                            fontSize: 12
                        },
                        itemStyle: {
                            areaColor: '#2e7d32'
                        }
                    },
                    data: mapData,
                    selectedMode: false
                }
            ]
        };
        
        chart.setOption(option);
        
        // 更新区域标签
        updateRegionTags(foundProvinces);
        
        // 在窗口大小变化时，重新绘制图表
        window.addEventListener('resize', function() {
            chart.resize();
        });
    };
    
    // 动态更新区域标签
    function updateRegionTags(provinces) {
        const regionListElement = document.querySelector('.region-list');
        if (!regionListElement) return;
        
        // 清空当前内容
        regionListElement.innerHTML = '';
        
        // 限制只显示前5个省份
        const displayProvinces = provinces.slice(0, 5);
        
        // 添加新标签
        displayProvinces.forEach(province => {
            const li = document.createElement('li');
            li.className = 'region-tag';
            li.textContent = province;
            regionListElement.appendChild(li);
        });
        
        // 如果有更多省份，显示"+更多"提示
        if (provinces.length > 5) {
            const li = document.createElement('li');
            li.className = 'region-tag more-tag';
            li.textContent = `+${provinces.length - 5}个省份`;
            regionListElement.appendChild(li);
        }
        
        // 如果没有省份，显示无数据信息
        if (provinces.length === 0) {
            const li = document.createElement('li');
            li.className = 'no-data';
            li.textContent = '暂无分布数据';
            regionListElement.appendChild(li);
        }
    }
    
    // 初始化分布地图
    initDistributionMap();
}); 