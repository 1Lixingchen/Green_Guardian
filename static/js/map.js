document.addEventListener('DOMContentLoaded', function() {
    // 初始化中国地图
    let chinaMap = null;
    let currentMapFilter = 'all';
    let currentFamilyFilter = '';
    let mapData = null;
    
    // 显示加载状态
    const mapContainer = document.getElementById('china-map');
    if (mapContainer) {
        mapContainer.innerHTML = '<div style="padding: 2rem; text-align: center;"><h3>正在加载地图数据...</h3><p>请稍候</p></div>';
    }
    
    // 定义区域划分
    const regions = {
        '东北地区': ['黑龙江', '吉林', '辽宁'],
        '华东地区': ['山东', '江苏', '上海', '浙江', '安徽', '江西', '福建', '台湾'],
        '华北地区': ['河北', '北京', '天津', '山西', '内蒙古'],
        '华中地区': ['河南', '湖北', '湖南'],
        '华南地区': ['广东', '广西', '海南', '香港', '澳门'],
        '西南地区': ['四川', '云南', '贵州', '重庆', '西藏'],
        '西北地区': ['新疆', '宁夏', '青海', '陕西', '甘肃']
    };
    
    // 初始化雷达图实例
    let levelOneRadarChart = null;
    let levelTwoRadarChart = null;
    
    // 使用AJAX加载地图数据
    fetch('/api/map-data')
        .then(response => {
            if (!response.ok) {
                throw new Error('网络请求失败');
            }
            return response.json();
        })
        .then(data => {
            mapData = data;
            if (!mapData || !mapData.provinces || !Array.isArray(mapData.provinces)) {
                throw new Error('地图数据格式不正确');
            }
            initChinaMap();
            initRadarCharts(); // 初始化雷达图
        })
        .catch(error => {
            console.error('地图数据加载失败:', error);
            // 显示友好的错误消息
            if (mapContainer) {
                mapContainer.innerHTML = `<div style="padding: 2rem; text-align: center;">
                    <h3>无法加载地图数据</h3>
                    <p>错误信息: ${error.message}</p>
                    <button onclick="location.reload()" class="btn-highlight" style="margin-top:1rem">重试</button>
                </div>`;
            }
        });
    
    // 初始化地图
    const initChinaMap = () => {
        const mapDom = document.getElementById('china-map');
        if (!mapDom) return;
        
        // 清除加载消息
        mapDom.innerHTML = '';
        
        chinaMap = echarts.init(mapDom);
        updateMapData();
        
        // 地图点击事件
        chinaMap.on('click', function(params) {
            if (params.name) {
                updateRegionInfo(params.name);
            }
        });
        
        window.addEventListener('resize', function() {
            if (chinaMap) chinaMap.resize();
        });
    };
    
    // 更新地图数据
    const updateMapData = () => {
        if (!chinaMap) return;
        
        // 根据筛选器过滤数据
        let filteredData = [...mapData.provinces];
        
        if (currentMapFilter === 'level-1') {
            filteredData = filteredData.map(province => ({
                ...province,
                value: province.levelOneCount || 0
            }));
        } else if (currentMapFilter === 'level-2') {
            filteredData = filteredData.map(province => ({
                ...province,
                value: province.levelTwoCount || 0
            }));
        } else {
            filteredData = filteredData.map(province => ({
                ...province,
                value: province.totalCount || 0
            }));
        }
        
        // 如果存在科属筛选，进一步过滤
        if (currentFamilyFilter) {
            filteredData = filteredData.map(province => {
                const familyData = province.familyData || {};
                return {
                    ...province,
                    value: familyData[currentFamilyFilter] || 0
                };
            });
        }
        
        // 计算最大值，确保至少为1（避免全为0的情况）
        const maxValue = Math.max(...filteredData.map(item => item.value || 0), 1);
        
        // 根据当前筛选类型选择不同的颜色方案
        let colorRange;
        if (currentMapFilter === 'level-1') {
            colorRange = ['#ffebee', '#c62828']; // 一级保护植物使用红色系
        } else if (currentMapFilter === 'level-2') {
            colorRange = ['#e3f2fd', '#1565c0']; // 二级保护植物使用蓝色系
        } else {
            colorRange = ['#e8f5e9', '#2e7d32']; // 总体使用绿色系
        }
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: function(params) {
                    const data = params.data || {};
                    let tipTitle = '珍稀植物';
                    if (currentMapFilter === 'level-1') {
                        tipTitle = '一级保护植物';
                    } else if (currentMapFilter === 'level-2') {
                        tipTitle = '二级保护植物';
                    }
                    
                    // 构建带有图片的提示框内容
                    let tooltipContent = `<div class="map-tooltip">`;
                    tooltipContent += `<h4>${params.name}</h4>`;
                    tooltipContent += `<p>${tipTitle}：${data.value || 0} 种</p>`;
                    
                    // 添加代表性植物图片展示
                    if (data.representativePlants && data.representativePlants.length > 0) {
                        tooltipContent += `<div class="tooltip-plants">`;
                        data.representativePlants.forEach(plant => {
                            tooltipContent += `
                                <div class="tooltip-plant">
                                    <img src="${plant.photo || '/static/images/plant-placeholder.jpg'}" alt="${plant.name}">
                                    <span>${plant.name}</span>
                                </div>
                            `;
                        });
                        tooltipContent += `</div>`;
                    }
                    
                    tooltipContent += `</div>`;
                    return tooltipContent;
                },
                backgroundColor: 'rgba(255,255,255,0.9)',
                borderColor: '#ccc',
                borderWidth: 1,
                padding: 10,
                textStyle: {
                    color: '#333'
                },
                extraCssText: 'max-width: 300px; box-shadow: 0 0 10px rgba(0,0,0,0.1);'
            },
            visualMap: {
                min: 0,
                max: maxValue,
                text: ['高', '低'],
                realtime: false,
                calculable: true,
                inRange: {
                    color: colorRange
                }
            },
            series: [
                {
                    name: '珍稀植物分布',
                    type: 'map',
                    map: 'china',
                    emphasis: {
                        label: {
                            show: true
                        }
                    },
                    data: filteredData
                }
            ]
        };
        
        chinaMap.setOption(option, true);
    };
    
    // 更新地区信息面板
    const updateRegionInfo = (regionName) => {
        const regionNameElement = document.getElementById('region-name');
        const totalCountElement = document.getElementById('total-count');
        const levelOneCountElement = document.getElementById('level-1-count');
        const levelTwoCountElement = document.getElementById('level-2-count');
        const regionPlantsElement = document.getElementById('region-plants');
        
        if (regionNameElement && totalCountElement && levelOneCountElement && levelTwoCountElement && regionPlantsElement) {
            // 查找选中地区的数据
            const regionData = mapData.provinces.find(province => province.name === regionName);
            
            if (regionData) {
                regionNameElement.textContent = regionName;
                totalCountElement.textContent = regionData.totalCount || 0;
                levelOneCountElement.textContent = regionData.levelOneCount || 0;
                levelTwoCountElement.textContent = regionData.levelTwoCount || 0;
                
                // 更新特有植物列表
                if (regionData.endemicPlants && regionData.endemicPlants.length > 0) {
                    let plantsHTML = '<h4>特有珍稀植物</h4><ul class="region-plant-list">';
                    
                    regionData.endemicPlants.forEach(plant => {
                        plantsHTML += `<li>
                            <a href="/plant/${plant.id}" title="${plant.latinName}">
                                ${plant.name} 
                                <span class="protection-level level-${plant.level}">${plant.level}</span>
                            </a>
                        </li>`;
                    });
                    
                    plantsHTML += '</ul>';
                    regionPlantsElement.innerHTML = plantsHTML;
                } else {
                    regionPlantsElement.innerHTML = '<p>该地区暂无特有珍稀植物数据</p>';
                }
            } else {
                regionNameElement.textContent = regionName;
                totalCountElement.textContent = '0';
                levelOneCountElement.textContent = '0';
                levelTwoCountElement.textContent = '0';
                regionPlantsElement.innerHTML = '<p>暂无该地区详细数据</p>';
            }
        }
    };
    
    // 筛选器变化监听 - 确保只有在地图初始化后才添加监听器
    const setupEventListeners = () => {
        const mapFilterSelect = document.getElementById('map-filter');
        if (mapFilterSelect) {
            mapFilterSelect.addEventListener('change', function() {
                if (!mapData) return;
                currentMapFilter = this.value;
                updateMapData();
            });
        }
        
        const familyFilterSelect = document.getElementById('family-filter');
        if (familyFilterSelect) {
            familyFilterSelect.addEventListener('change', function() {
                if (!mapData) return;
                currentFamilyFilter = this.value;
                updateMapData();
            });
        }
    };
    
    // 初始化雷达图
    const initRadarCharts = () => {
        if (!mapData || !mapData.provinces) return;
        
        const levelOneData = calculateRegionalData('levelOneCount');
        const levelTwoData = calculateRegionalData('levelTwoCount');
        
        // 初始化一级保护植物雷达图
        const levelOneRadar = document.getElementById('level-one-radar');
        if (levelOneRadar) {
            levelOneRadarChart = echarts.init(levelOneRadar);
            setRadarOption(levelOneRadarChart, '一级保护植物分布', levelOneData);
        }
        
        // 初始化二级保护植物雷达图
        const levelTwoRadar = document.getElementById('level-two-radar');
        if (levelTwoRadar) {
            levelTwoRadarChart = echarts.init(levelTwoRadar);
            setRadarOption(levelTwoRadarChart, '二级保护植物分布', levelTwoData);
        }
        
        // 添加窗口大小变化监听
        window.addEventListener('resize', function() {
            if (levelOneRadarChart) levelOneRadarChart.resize();
            if (levelTwoRadarChart) levelTwoRadarChart.resize();
        });
    };
    
    // 计算各地区的植物数量
    const calculateRegionalData = (countType) => {
        const regionalData = {};
        
        // 初始化各地区数据
        Object.keys(regions).forEach(region => {
            regionalData[region] = 0;
        });
        
        // 遍历省份数据，累加到对应地区
        mapData.provinces.forEach(province => {
            if (!province.name) return;
            
            // 查找该省份所属地区
            for (const [region, provinces] of Object.entries(regions)) {
                if (provinces.includes(province.name)) {
                    regionalData[region] += province[countType] || 0;
                    break;
                }
            }
        });
        
        return regionalData;
    };
    
    // 设置雷达图选项
    const setRadarOption = (chart, title, data) => {
        // 提取最大值用于radar.indicator
        const maxValue = Math.max(...Object.values(data)) || 100;
        
        // 构建indicator数组
        const indicators = Object.keys(regions).map(region => {
            return { name: region, max: maxValue };
        });
        
        // 构建雷达图系列数据
        const seriesData = [{
            value: Object.values(data),
            name: title,
            areaStyle: {
                color: title.includes('一级') ? 
                    'rgba(220, 53, 69, 0.2)' : 'rgba(0, 123, 255, 0.2)'
            },
            lineStyle: {
                color: title.includes('一级') ? '#dc3545' : '#007bff'
            },
            itemStyle: {
                color: title.includes('一级') ? '#dc3545' : '#007bff'
            }
        }];
        
        // 设置雷达图选项
        const option = {
            title: {
                text: title,
                textStyle: {
                    fontSize: 16,
                    color: '#333'
                },
                left: 'center'
            },
            tooltip: {
                trigger: 'item'
            },
            radar: {
                indicator: indicators,
                radius: '65%',
                center: ['50%', '55%'],
                name: {
                    textStyle: {
                        color: '#333',
                        fontSize: 12
                    }
                },
                splitArea: {
                    areaStyle: {
                        color: ['rgba(114, 172, 209, 0.05)', 'rgba(114, 172, 209, 0.1)']
                    }
                }
            },
            series: [{
                type: 'radar',
                data: seriesData
            }]
        };
        
        chart.setOption(option);
    };
    
    // 设置事件监听器
    setupEventListeners();
}); 