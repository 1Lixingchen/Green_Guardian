document.addEventListener('DOMContentLoaded', function() {
    // 获取DOM元素
    const searchInput = document.getElementById('search-input');
    const searchBtn = document.getElementById('search-btn');
    const protectionLevelSelect = document.getElementById('protection-level');
    const familySelect = document.getElementById('family-filter');
    const viewButtons = document.querySelectorAll('.view-btn');
    const plantsList = document.querySelector('.plants-list');
    const plantsGrid = document.querySelector('.plants-grid');
    
    // 表格行动画效果
    const tableRows = document.querySelectorAll('#plants-table tbody tr');
    tableRows.forEach((row, index) => {
        row.style.opacity = "0";
        row.style.transform = "translateY(20px)";
        setTimeout(() => {
            row.style.transition = "opacity 0.4s ease, transform 0.4s ease";
            row.style.opacity = "1";
            row.style.transform = "translateY(0)";
        }, 50 * index);
    });
    
    // 如果URL有搜索参数，填充表单
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('search')) {
        searchInput.value = urlParams.get('search');
    }
    if (urlParams.has('level')) {
        protectionLevelSelect.value = urlParams.get('level');
    }
    if (urlParams.has('family')) {
        familySelect.value = urlParams.get('family');
    }
    
    // 视图切换事件
    viewButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const view = this.dataset.view;
            
            // 移除所有按钮的active类
            viewButtons.forEach(b => b.classList.remove('active'));
            
            // 添加active类到当前按钮
            this.classList.add('active');
            
            // 显示/隐藏相应视图
            if (view === 'table') {
                plantsList.style.display = 'block';
                plantsGrid.style.display = 'none';
            } else {
                plantsList.style.display = 'none';
                plantsGrid.style.display = 'grid';
            }
        });
    });
    
    // 搜索按钮点击事件
    searchBtn.addEventListener('click', function() {
        applyFilters();
    });
    
    // 回车键搜索
    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            applyFilters();
        }
    });
    
    // 下拉菜单变化时搜索
    protectionLevelSelect.addEventListener('change', applyFilters);
    familySelect.addEventListener('change', applyFilters);
    
    // 应用筛选器
    function applyFilters() {
        const searchTerm = searchInput.value.trim();
        const level = protectionLevelSelect.value;
        const family = familySelect.value;
        
        // 构建查询参数
        let queryParams = new URLSearchParams();
        
        if (searchTerm) {
            queryParams.set('search', searchTerm);
        }
        
        if (level) {
            queryParams.set('level', level);
        }
        
        if (family) {
            queryParams.set('family', family);
        }
        
        // 重置到第一页
        queryParams.set('page', '1');
        
        // 跳转到筛选后的URL
        window.location.href = `${window.location.pathname}?${queryParams.toString()}`;
    }
    
    // 图片加载错误处理
    document.querySelectorAll('.plant-card-img img').forEach(img => {
        img.addEventListener('error', function() {
            this.src = '/static/images/plant-placeholder.jpg';
            console.log('图片加载失败:', this.getAttribute('src'));
        });
    });
}); 