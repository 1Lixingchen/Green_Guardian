document.addEventListener('DOMContentLoaded', function() {
    // 初始化轮播图
    initCarousel();
});

function initCarousel() {
    // 获取外层容器
    const container = document.querySelector('.carousel-items');
    if (!container) return;

    // 获取所有子元素
    const items = container.querySelectorAll('.carousel-item');
    if (items.length === 0) return;

    // 获取容器宽度
    const containerWidth = container.offsetWidth;
    // 获取容器高度
    const containerHeight = container.offsetHeight;
    // 设置子元素大小为容器高度
    const itemSize = containerHeight;
    // 子元素数量
    const itemCount = items.length;
    // 计算半径
    const radius = Math.round((itemSize / 1.8) / Math.tan(Math.PI / itemCount));
    // 计算每个子元素的角度
    const theta = 360 / itemCount;
    // 当前选中的子元素索引
    let selectedIndex = 0;

    function rotateContainer() {
        // 计算旋转角度
        const angle = theta * selectedIndex * -1;
        // 设置容器的旋转和平移效果
        container.style.transform = 'translateZ(' + -radius + 'px) ' + 'rotateX(' + -angle + 'deg)';
        // 计算当前选中的子元素索引
        const itemIndex = selectedIndex < 0 ? (itemCount - ((selectedIndex * -1) % itemCount)) : (selectedIndex % itemCount);

        items.forEach((item, index) => {
            if (itemIndex === index) {
                // 添加选中样式
                item.classList.add('selected');
            } else {
                // 移除选中样式
                item.classList.remove('selected');
            }
        });
    }

    function selectPrev() {
        // 选中上一个子元素
        selectedIndex--;
        // 旋转容器
        rotateContainer();
    }

    function selectNext() {
        // 选中下一个子元素
        selectedIndex++;
        // 旋转容器
        rotateContainer();
    }

    // 获取上一个按钮
    const prevButton = document.querySelector('.carousel-prev');
    // 绑定点击事件
    if (prevButton) {
        prevButton.addEventListener('click', selectPrev);
    }

    // 获取下一个按钮
    const nextButton = document.querySelector('.carousel-next');
    // 绑定点击事件
    if (nextButton) {
        nextButton.addEventListener('click', selectNext);
    }

    // 自动轮播
    let autoplayInterval;

    function startAutoplay() {
        autoplayInterval = setInterval(selectNext, 3000);
    }

    function stopAutoplay() {
        clearInterval(autoplayInterval);
    }

    // 鼠标悬停时停止自动轮播
    container.addEventListener('mouseenter', stopAutoplay);
    container.addEventListener('mouseleave', startAutoplay);

    // 初始化轮播图
    function init() {
        items.forEach((item, i) => {
            // 计算每个子元素的角度
            const itemAngle = theta * i;
            // 设置每个子元素的旋转和平移效果
            item.style.transform = 'rotateX(' + -itemAngle + 'deg) translateZ(' + radius + 'px)';
        });
        // 初始化旋转容器
        rotateContainer();
        // 开始自动轮播
        startAutoplay();
    }

    // 调用初始化函数
    init();

    // 窗口调整大小时重新初始化
    window.addEventListener('resize', function() {
        stopAutoplay();
        init();
    });
}
