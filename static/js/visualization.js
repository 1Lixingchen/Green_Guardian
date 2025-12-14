document.addEventListener('DOMContentLoaded', function() {
    // 确保visualizationData变量存在
    if (typeof visualizationData === 'undefined') {
        console.error('可视化数据未定义');
        return;
    }
    
    // 填充洞察内容
    if (typeof insightsData !== 'undefined') {
        document.querySelector('.insight-card:nth-child(1) .insight-content').textContent = insightsData.geographic_concentration;
        document.querySelector('.insight-card:nth-child(2) .insight-content').textContent = insightsData.family_diversity;
        document.querySelector('.insight-card:nth-child(3) .insight-content').textContent = insightsData.endangerment_analysis;
        document.querySelector('.insight-card:nth-child(4) .insight-content').textContent = insightsData.altitude_analysis;
        document.querySelector('.insight-card:nth-child(5) .insight-content').textContent = insightsData.policy_impact;
        document.querySelector('.insight-card:nth-child(6) .insight-content').textContent = insightsData.protection_suggestions;
    }
    
    // 根据窗口大小调整图表
    const resizeCharts = () => {
        const charts = echarts.getInstanceByDom 
            ? Array.from(document.querySelectorAll('.chart-area')).map(el => echarts.getInstanceByDom(el)).filter(Boolean)
            : [];
        charts.forEach(chart => chart.resize());
    };
    
    window.addEventListener('resize', resizeCharts);
    
    // 初始化保护级别分布图
    const initProtectionLevelChart = () => {
        const chartDom = document.getElementById('protection-level-chart');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: '{a} <br/>{b}: {c} ({d}%)'
            },
            legend: {
                orient: 'horizontal',
                bottom: 10,
                data: ['一级保护植物', '二级保护植物']
            },
            series: [
                {
                    name: '保护级别',
                    type: 'pie',
                    radius: ['30%', '60%'],
                    avoidLabelOverlap: false,
                    itemStyle: {
                        borderRadius: 10,
                        borderColor: '#fff',
                        borderWidth: 2
                    },
                    label: {
                        show: true,
                        formatter: '{b}: {c} ({d}%)'
                    },
                    emphasis: {
                        label: {
                            show: true,
                            fontSize: '18',
                            fontWeight: 'bold'
                        }
                    },
                    data: [
                        {
                            value: visualizationData.levelOne || 0,
                            name: '一级保护植物',
                            itemStyle: {color: '#dc3545'}
                        },
                        {
                            value: visualizationData.levelTwo || 0,
                            name: '二级保护植物',
                            itemStyle: {color: '#ffb300'}
                        }
                    ]
                }
            ]
        };
        
        chart.setOption(option);
    };
    
    // 初始化海拔分布等高线图
    const initAltitudeChart = () => {
        const chartDom = document.getElementById('altitude-chart');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        // 海拔数据，确保有默认值
        const altitudeData = (visualizationData && visualizationData.altitudeDistribution) || [
            {range: "0-500m", count: 0},
            {range: "500-1000m", count: 0},
            {range: "1000-1500m", count: 0},
            {range: "1500-2000m", count: 0},
            {range: "2000-2500m", count: 0},
            {range: "2500-3000m", count: 0},
            {range: "3000-3500m", count: 0},
            {range: "3500-4000m", count: 0},
            {range: "4000m以上", count: 0}
        ];
        
        // 计算最大值用于设置Y轴
        const maxCount = Math.max(...altitudeData.map(item => item.count || 0), 1);
        
        const option = {
            title: {
                text: '',
                left: 'center',
                top: 0,
                textStyle: {
                    fontSize: 14
                }
            },
            tooltip: {
                trigger: 'axis',
                formatter: function(params) {
                    const param = params[0];
                    return `${param.name}<br/>${param.marker}物种数量: ${param.value}种`;
                },
                axisPointer: {
                    type: 'cross',
                    label: {
                        backgroundColor: '#6a7985'
                    }
                }
            },
            grid: {
                left: '5%',
                right: '5%',
                bottom: '12%',
                top: '18%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                name: '',
                nameLocation: 'middle',
                nameGap: 30,
                data: altitudeData.map(item => item.range),
                axisLabel: {
                    interval: 0,
                    rotate: 30,
                    fontSize: 10
                },
                axisLine: {
                    lineStyle: {
                        color: '#333'
                    }
                },
                axisTick: {
                    alignWithLabel: true
                }
            },
            yAxis: {
                type: 'value',
                name: '物种数量',
                nameLocation: 'middle',
                nameGap: 30,
                max: Math.ceil(maxCount * 1.2), // 为了图表美观，将最大值稍微放大
                minInterval: 1,
                axisLine: {
                    show: true,
                    lineStyle: {
                        color: '#333'
                    }
                },
                splitLine: {
                    show: true,
                    lineStyle: {
                        color: 'rgba(0,0,0,0.05)'
                    }
                }
            },
            visualMap: {
                show: false,
                dimension: 1,
                pieces: [
                    {lt: 10, color: '#096'}, // 低海拔区域（绿色）
                    {gte: 10, lt: 20, color: '#ffde33'}, // 中低海拔（黄色）
                    {gte: 20, lt: 30, color: '#ff9933'}, // 中海拔（橙色）
                    {gte: 30, color: '#cc0033'} // 高海拔（红色）
                ]
            },
            series: [
                // 海拔线图
                {
                    name: '物种数量',
                    type: 'line',
                    smooth: true,
                    symbol: 'circle',
                    symbolSize: 8,
                    sampling: 'average',
                    itemStyle: {
                        color: '#00897b'
                    },
                    areaStyle: {
                        color: {
                            type: 'linear',
                            x: 0, y: 0, x2: 0, y2: 1,
                            colorStops: [
                                {offset: 0, color: 'rgba(0, 137, 123, 0.8)'},
                                {offset: 1, color: 'rgba(0, 137, 123, 0.1)'}
                            ]
                        }
                    },
                    data: altitudeData.map(item => item.count),
                    markLine: {
                        silent: true,
                        lineStyle: {
                            color: '#333'
                        },
                        data: [
                            {
                                name: '平均海拔分布',
                                type: 'average',
                                label: {
                                    formatter: '平均分布: {c}'
                                }
                            }
                        ]
                    },
                    markPoint: {
                        data: [
                            {
                                name: '最高值',
                                type: 'max',
                                symbolSize: 40,
                                itemStyle: {
                                    color: 'rgba(255, 70, 131, 0.8)'
                                },
                                label: {
                                    formatter: '最高: {c}种'
                                }
                            }
                        ]
                    }
                }
            ]
        };
        
        try {
            chart.setOption(option);
            
            // 监听图表交互
            chart.on('click', function(params) {
                console.log(`选中的海拔区间: ${params.name}, 物种数量: ${params.value}`);
            });
        } catch (e) {
            console.error('海拔图表渲染错误:', e);
        }
    };
    
    // 初始化科属分布图
    const initFamilyChart = () => {
        const chartDom = document.getElementById('family-chart');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        // 确保数据存在
        const familyData = visualizationData.familyDistribution || [];
        console.log("科属分布数据:", familyData);
        
        if (!familyData.length) {
            chart.setOption({
                title: {
                    text: '暂无科属分布数据',
                    left: 'center',
                    top: 'middle',
                    textStyle: {
                        color: '#999',
                        fontSize: 14
                    }
                }
            });
            return;
        }
        
        // 定义传统绿色系配色方案
        const testgreenColors = [
            '#1a8f51', '#2ba56a', '#3eb370', '#50c785', '#6bd097',
            '#84dba8', '#9ee5ba', '#b8f0cc', '#004d40', '#00695c',
            '#00796b', '#00897b', '#009688', '#26a69a', '#4db6ac'
        ];
        const greenColors = testgreenColors.reverse();
        
        // 科属分布条形图配置
        const option = {
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                },
                formatter: '{b}: {c} 种'
            },
            grid: {
                left: '3%',
                right: '10%',
                bottom: '3%',
                containLabel: true
            },
            xAxis: {
                type: 'value',
                name: '物种数量',
                nameLocation: 'middle',
                nameGap: 30,
                axisLine: {
                    lineStyle: {
                        color: '#777'
                    }
                },
                splitLine: {
                    lineStyle: {
                        type: 'dashed',
                        color: '#eee'
                    }
                }
            },
            yAxis: {
                type: 'category',
                data: [],  // 先为空，稍后通过动画添加
                axisLabel: {
                    interval: 0,
                    rotate: 0,
                    color: '#2e7d32',
                    fontWeight: 'bold'
                },
                axisLine: {
                    lineStyle: {
                        color: '#2e7d32'
                    }
                }
            },
            series: [
                {
                    name: '物种数量',
                    type: 'bar',
                    data: [],  // 先为空，稍后通过动画添加
                    itemStyle: {
                        color: function(params) {
                            // 使用绿色渐变
                            return new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                                {offset: 0, color: greenColors[params.dataIndex % greenColors.length]},
                                {offset: 1, color: greenColors[(params.dataIndex + 3) % greenColors.length]}
                            ]);
                        }
                    },
                    emphasis: {
                        itemStyle: {
                            shadowBlur: 10,
                            shadowColor: 'rgba(0, 100, 0, 0.5)'
                        }
                    },
                    barWidth: '60%',
                    label: {
                        show: true,
                        position: 'right',
                        formatter: '{c}',
                        color: '#006400'
                    },
                    // 添加动画延迟
                    animationDelay: function(idx) {
                        return idx * 120;
                    }
                }
            ],
            // 设置整体动画效果
            animationEasing: 'elasticOut',
            animationDelayUpdate: function(idx) {
                return idx * 5;
            },
            animationDuration: 1200
        };
        
        // 先设置空数据的配置
        chart.setOption(option);
        
        // 然后使用动态加载效果
        setTimeout(function() {
            // 渐进式展示数据
            chart.setOption({
                yAxis: {
                    data: familyData.map(item => item.name)
                },
                series: [{
                    data: familyData.map((item, index) => ({
                        value: item.value,
                        itemStyle: {
                            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                                {offset: 0, color: greenColors[index % greenColors.length]},
                                {offset: 1, color: greenColors[(index + 3) % greenColors.length]}
                            ])
                        }
                    }))
                }]
            });
        }, 500);  // 延迟500毫秒加载数据，产生动画效果
        
        // 添加点击交互
        chart.on('click', function(params) {
            console.log(`选中的科属: ${params.name}, 物种数量: ${params.value}`);
        });
    };
    
    // 初始化词云图，增加动态交互效果
    const initWordCloudChart = () => {
        const chartDom = document.getElementById('word-cloud-chart');
        if (!chartDom) return;
        
        console.log("初始化词云图...");
        const chart = echarts.init(chartDom);
        
        // 从可视化数据中获取词云数据
        let wordCloudData = visualizationData.wordCloudData || [];
        console.log(`原始词云数据项数: ${wordCloudData.length}`);
        
        // 确保词云数据不为空
        if (!wordCloudData.length) {
            console.log('词云数据为空，使用默认数据');
            wordCloudData = [
                {"name": "常绿乔木", "value": 120},
                {"name": "落叶乔木", "value": 115},
                {"name": "灌木", "value": 110},
                {"name": "草本", "value": 105},
                {"name": "花冠", "value": 100},
                {"name": "叶片", "value": 95},
                {"name": "花瓣", "value": 90},
                {"name": "雄蕊", "value": 85},
                {"name": "雌蕊", "value": 80},
                {"name": "种子", "value": 75}
            ];
        }
        
        // 处理数据 - 确保value是数值而非字符串
        wordCloudData = wordCloudData.map(item => ({
            name: item.name,
            value: typeof item.value === 'string' ? parseInt(item.value) : item.value
        }));
        
        // 设置绿色渐变色列表 - 使用更丰富的渐变
        const colorList = [
            '#1a8f51', '#2fac63', '#4fb973', '#6ec682', '#3eb370', 
            '#2e8b57', '#228b22', '#006400', '#3cb371', '#32cd32',
            '#00a550', '#00a86b', '#00ae68', '#008b45', '#006e51'
        ];
        
        // 扩展的中国绿色传统色名
        const traditionalColors = [
            '#3de1ad', // 碧色
            '#2edfa3', // 青翠
            '#25f900', // 苍翠
            '#00bc12', // 油绿
            '#1bd1a5', // 碧绿
            '#40de5a', // 葱青
            '#00e09e', // 青碧
            '#00e079', // 翡翠色
            '#c0ebd7', // 青白
            '#50c785'  // 松花绿
        ];
        
        const allColors = [...colorList, ...traditionalColors];
        
        const option = {
            tooltip: {
                show: true,
                formatter: function(params) {
                    return `<div style="padding: 3px 6px;">
                              <div style="font-weight: bold; margin-bottom: 2px;">${params.name}</div>
                              <div>频率指数: <span style="color:#ff7034; font-weight: bold;">${params.value}</span></div>
                           </div>`;
                },
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                borderColor: '#e0e0e0',
                borderWidth: 1,
                textStyle: {
                    color: '#333'
                },
                extraCssText: 'box-shadow: 0 3px 10px rgba(0, 0, 0, 0.15);'
            },
            series: [{
                type: 'wordCloud',
                shape: 'circle',
                left: 'center',
                top: 'center',
                width: '90%',
                height: '90%',
                right: null,
                bottom: null,
                sizeRange: [12, 60],
                rotationRange: [-45, 45],
                rotationStep: 15,
                gridSize: 6,
                drawOutOfBound: false,
                layoutAnimation: true,
                textStyle: {
                    fontFamily: 'sans-serif',
                    fontWeight: 'bold',
                    color: function() {
                        return allColors[Math.floor(Math.random() * allColors.length)];
                    }
                },
                emphasis: {
                    textStyle: {
                        fontSize: 26,
                        shadowBlur: 10,
                        shadowColor: 'rgba(0, 0, 0, 0.3)'
                    }
                },
                data: wordCloudData
            }]
        };
        
        try {
            chart.setOption(option);
            console.log("词云图已初始化");
            
            // 添加交互事件 - 改进点击效果
            chart.on('click', function(params) {
                console.log(`点击了词云中的: ${params.name}, 值: ${params.value}`);
                
                // 点击动画效果
                const originOption = chart.getOption();
                const newData = originOption.series[0].data.map(item => {
                    if (item.name === params.name) {
                        // 被点击的词变大且颜色更亮
                        return {
                            ...item,
                            textStyle: {
                                fontSize: Math.min(60, item.value * 0.2 + 30),
                                color: '#ff7034',  // 高亮色
                                fontWeight: 'bold',
                                shadowBlur: 10,
                                shadowColor: 'rgba(255, 112, 52, 0.5)'
                            }
                        };
                    }
                    return item;
                });
                
                // 更新数据
                chart.setOption({
                    series: [{
                        data: newData
                    }]
                });
                
                // 2秒后恢复原样
                setTimeout(() => {
                    chart.setOption(originOption);
                }, 2000);
            });
            
            // 添加动态效果 - 词云缓慢旋转和颜色变化
            let angle = 0;
            let colorIndex = 0;
            
            setInterval(() => {
                angle = (angle + 2) % 360;
                chart.setOption({
                    series: [{
                        rotationRange: [angle - 45, angle + 45],
                        layoutAnimation: true
                    }]
                });
            }, 5000);  // 每5秒旋转一次
            
            // 定期随机高亮一个词
            let lastHighlightIndex = -1;
            const randomHighlight = () => {
                if (wordCloudData.length === 0) return;
                
                // 取消上一个高亮
                if (lastHighlightIndex >= 0) {
                    chart.dispatchAction({
                        type: 'downplay',
                        seriesIndex: 0,
                        dataIndex: lastHighlightIndex
                    });
                }
                
                // 随机选择一个词高亮
                const randomIndex = Math.floor(Math.random() * wordCloudData.length);
                lastHighlightIndex = randomIndex;
                
                chart.dispatchAction({
                    type: 'highlight',
                    seriesIndex: 0,
                    dataIndex: randomIndex
                });
                
                // 显示提示
                chart.dispatchAction({
                    type: 'showTip',
                    seriesIndex: 0,
                    dataIndex: randomIndex
                });
                
                // 3秒后取消高亮
                setTimeout(() => {
                    chart.dispatchAction({
                        type: 'downplay',
                        seriesIndex: 0,
                        dataIndex: randomIndex
                    });
                    
                    chart.dispatchAction({
                        type: 'hideTip'
                    });
                    
                    lastHighlightIndex = -1;
                }, 3000);
            };
            
            // 每10秒随机高亮一个词
            const highlightInterval = setInterval(randomHighlight, 10000);
            
            // 鼠标悬停时停止随机高亮
            chartDom.addEventListener('mouseenter', () => {
                clearInterval(highlightInterval);
            });
            
            // 鼠标离开时恢复随机高亮
            chartDom.addEventListener('mouseleave', () => {
                setTimeout(randomHighlight, 5000);
            });
            
        } catch (e) {
            console.error('词云图渲染错误:', e);
        }
    };
    
    // 初始化数据对比图（目前没有数据，预留）
    const initDataComparisonChart = () => {
        const chartDom = document.getElementById('data-comparison-chart');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        // 这里预留数据对比逻辑
        // dataComparison暂时为空
        
        const option = {
            tooltip: {
                trigger: 'axis',
                axisPointer: {
                    type: 'shadow'
                }
            },
            legend: {
                data: ['旧数据', '新数据'],
                bottom: 10
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '15%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                data: []
            },
            yAxis: {
                type: 'value',
                name: '物种数量'
            },
            series: [
                {
                    name: '旧数据',
                    type: 'bar',
                    data: []
                },
                {
                    name: '新数据',
                    type: 'bar',
                    data: []
                }
            ]
        };
        
        chart.setOption(option);
    };
    
    // 初始化自然保护区趋势图
    function initProtectedAreaTrendChart() {
        const chartDom = document.getElementById('protected-area-chart');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        // 检查数据是否存在
        if (!visualizationData.protectedAreaTrends || 
            !Array.isArray(visualizationData.protectedAreaTrends) ||
            visualizationData.protectedAreaTrends.length === 0) {
            
            // 如果没有数据，显示占位数据
            displayPlaceholderData(chart);
            return;
        }
        
        console.log("保护区趋势数据:", visualizationData.protectedAreaTrends);
        
        // 提取年份作为X轴数据
        const years = [];
        for (let year = 2012; year <= 2023; year++) {
            years.push(year.toString() + '年');
        }
        
        // 提取省份和相应的数据系列
        const allProvinces = [];
        const seriesData = [];
        
        // 默认选中的省份（初始显示5个）
        const defaultSelectedProvinces = ['云南', '四川', '广西', '湖北', '浙江'];
        const selectedLegend = {};
        
        // 为每个省份创建数据系列，并设置默认显示状态
        visualizationData.protectedAreaTrends.forEach(item => {
            if (!item || !item.region) {
                console.error("数据项格式不正确:", item);
                return;
            }
            
            const province = item.region;
            allProvinces.push(province);
            
            // 提取每年数据
            const yearData = [];
            years.forEach(year => {
                // 确保数据存在且为数字
                const value = item[year] !== undefined ? Number(item[year]) : 0;
                yearData.push(value);
            });
            
            // 为每个省份创建一个系列
            seriesData.push({
                name: province,
                type: 'line',
                data: yearData,
                smooth: true,
                symbol: 'circle',
                symbolSize: 6,
                lineStyle: {
                    width: 2
                },
                emphasis: {
                    focus: 'series',
                    lineStyle: {
                        width: 4
                    }
                }
            });
            
            // 设置默认选中状态
            selectedLegend[province] = defaultSelectedProvinces.includes(province);
        });
        
        // 设置图表选项
        const option = {
            tooltip: {
                trigger: 'axis',
                formatter: function(params) {
                    let result = params[0].axisValue + '<br/>';
                    params.forEach(param => {
                        result += `${param.marker} ${param.seriesName}: ${param.value} 个<br/>`;
                    });
                    return result;
                }
            },
            legend: {
                type: 'scroll',  // 使用滚动图例
                data: allProvinces,
                bottom: 0,
                padding: [5, 10],
                itemGap: 10,
                itemWidth: 15,
                itemHeight: 8,
                pageButtonPosition: 'end',
                pageButtonItemGap: 5,
                pageButtonGap: 5,
                pageIconColor: '#666',
                pageIconInactiveColor: '#aaa',
                pageIconSize: 12,
                pageTextStyle: {
                    color: '#666'
                },
                selected: selectedLegend,
                textStyle: {
                    fontSize: 12
                }
            },
            grid: {
                left: '3%',
                right: '4%',
                bottom: '15%',
                top: '3%',
                containLabel: true
            },
            xAxis: {
                type: 'category',
                boundaryGap: false,
                data: years,
                axisLabel: {
                    interval: 0,
                    rotate: 30,
                    fontSize: 10,
                    hideOverlap: true
                }
            },
            yAxis: {
                type: 'value',
                name: '保护区数量',
                nameLocation: 'middle',
                nameGap: 40,
                axisLine: {
                    show: true
                },
                splitLine: {
                    lineStyle: {
                        type: 'dashed'
                    }
                }
            },
            series: seriesData,
            color: [
                '#1e88e5', '#43a047', '#e53935', '#fb8c00', '#8e24aa', '#00acc1',
                '#3949ab', '#00897b', '#d81b60', '#ef6c00', '#5e35b1', '#039be5',
                '#1565c0', '#2e7d32', '#c62828', '#6d4c41', '#5c6bc0', '#26a69a'
            ],
            animationDuration: 1500,
            animationEasing: 'cubicInOut'
        };
        
        chart.setOption(option);
        
        // 点击省份名称时的互动效果
        chart.on('legendselectchanged', function(params) {
            console.log('选中的省份:', params.name);
        });
    }
    
    // 初始化所有图表
    initProtectionLevelChart();
    initAltitudeChart();
    initFamilyChart();
    initWordCloudChart();
    initDataComparisonChart();
    initProtectedAreaTrendChart();
}); 