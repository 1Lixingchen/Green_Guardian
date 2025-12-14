document.addEventListener('DOMContentLoaded', function() {
    // 初始化保护级别分布图表
    const initProtectionLevelChart = () => {
        const chartDom = document.getElementById('protection-level-chart');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        const option = {
            color: ['#dc3545', '#ffb300'],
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
                    radius: ['40%', '70%'],
                    avoidLabelOverlap: false,
                    itemStyle: {
                        borderRadius: 10,
                        borderColor: '#fff',
                        borderWidth: 2
                    },
                    label: {
                        show: false,
                        position: 'center'
                    },
                    emphasis: {
                        label: {
                            show: true,
                            fontSize: '18',
                            fontWeight: 'bold'
                        }
                    },
                    labelLine: {
                        show: false
                    },
                    data: [
                        { value: 67, name: '一级保护植物' },
                        { value: 289, name: '二级保护植物' }
                    ]
                }
            ]
        };
        
        chart.setOption(option);
        
        // 响应窗口调整大小
        window.addEventListener('resize', function() {
            chart.resize();
        });
    };
    
    // 初始化分布地图
    const initDistributionMap = () => {
        const chartDom = document.getElementById('distribution-map');
        if (!chartDom) return;
        
        const chart = echarts.init(chartDom);
        
        const option = {
            tooltip: {
                trigger: 'item',
                formatter: '{b}: {c} 种'
            },
            visualMap: {
                min: 0,
                max: 200,
                text: ['高', '低'],
                realtime: false,
                calculable: true,
                inRange: {
                    color: ['#e0f7fa', '#006064']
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
                    data: [
                        { name: '云南', value: 187 },
                        { name: '四川', value: 156 },
                        { name: '广西', value: 112 },
                        { name: '西藏', value: 98 },
                        { name: '广东', value: 78 },
                        { name: '贵州', value: 75 },
                        { name: '湖南', value: 65 },
                        { name: '湖北', value: 58 },
                        { name: '江西', value: 45 },
                        { name: '浙江', value: 42 },
                        { name: '福建', value: 40 },
                        { name: '海南', value: 38 },
                        { name: '陕西', value: 35 },
                        { name: '甘肃', value: 30 },
                        { name: '安徽', value: 28 },
                        { name: '河南', value: 25 },
                        { name: '山西', value: 20 },
                        { name: '江苏', value: 18 },
                        { name: '河北', value: 15 },
                        { name: '内蒙古', value: 12 },
                        { name: '山东', value: 10 },
                        { name: '辽宁', value: 8 },
                        { name: '吉林', value: 5 },
                        { name: '黑龙江', value: 5 },
                        { name: '宁夏', value: 3 },
                        { name: '新疆', value: 15 },
                        { name: '青海', value: 20 },
                        { name: '北京', value: 2 },
                        { name: '天津', value: 1 },
                        { name: '上海', value: 1 },
                        { name: '重庆', value: 45 }
                    ]
                }
            ]
        };
        
        chart.setOption(option);
        
        window.addEventListener('resize', function() {
            chart.resize();
        });
    };
    
    // 初始化图表
    initProtectionLevelChart();
    initDistributionMap();
    
    // 修改手风琴效果为悬停触发
    const accordionBoxes = document.querySelectorAll('.accordion-box');
    
    // 为每个元素添加鼠标悬停事件
    accordionBoxes.forEach(box => {
        box.addEventListener('mouseenter', function() {
            // 移除其他元素的活动状态
            accordionBoxes.forEach(item => {
                item.classList.remove('active');
            });
            
            // 为当前元素添加活动状态
            this.classList.add('active');
        });
        
        // 不需要鼠标离开事件，保持当前悬停的元素处于激活状态
    });
    
    // 为每个植物项添加链接跳转功能
    accordionBoxes.forEach(box => {
        const link = box.querySelector('.plant-link');
        if (link) {
            const href = link.getAttribute('href');
            box.addEventListener('click', function(e) {
                // 如果点击的是链接本身，让它正常工作
                if (e.target === link || link.contains(e.target)) {
                    return;
                }
                
                // 否则，点击整个卡片也会导航到详情页
                window.location.href = href;
            });
        }
    });
    
    // 图片加载错误处理
    document.querySelectorAll('.accordion-box img').forEach(img => {
        img.addEventListener('error', function() {
            // 使用默认图片
            this.src = '/static/images/plant-placeholder.jpg';
            console.log('图片加载失败:', this.getAttribute('data-photo'));
        });
    });
}); 