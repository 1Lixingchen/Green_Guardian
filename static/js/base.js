// 基础脚本
document.addEventListener('DOMContentLoaded', function() {
    // 移动端导航菜单切换
    const setupMobileNavigation = () => {
        const navToggleBtn = document.createElement('button');
        navToggleBtn.className = 'nav-toggle';
        navToggleBtn.innerHTML = '<span></span><span></span><span></span>';
        
        const headerContainer = document.querySelector('.header-container');
        const mainNav = document.querySelector('.main-nav');
        
        if (headerContainer && mainNav && window.innerWidth <= 768) {
            headerContainer.insertBefore(navToggleBtn, mainNav);
            
            navToggleBtn.addEventListener('click', function() {
                this.classList.toggle('active');
                mainNav.classList.toggle('active');
            });
        }
    };
    
    // 检测页面滚动以便添加阴影效果
    const handleHeaderShadow = () => {
        const header = document.querySelector('header');
        
        if (header) {
            window.addEventListener('scroll', function() {
                if (window.scrollY > 50) {
                    header.classList.add('scrolled');
                } else {
                    header.classList.remove('scrolled');
                }
            });
        }
    };
    
    // 平滑滚动到锚点
    const setupSmoothScroll = () => {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function(e) {
                if (this.getAttribute('href').length > 1) {
                    e.preventDefault();
                    
                    const targetId = this.getAttribute('href');
                    const targetElement = document.querySelector(targetId);
                    
                    if (targetElement) {
                        window.scrollTo({
                            top: targetElement.offsetTop - 80,
                            behavior: 'smooth'
                        });
                    }
                }
            });
        });
    };
    
    // 初始化功能
    setupMobileNavigation();
    handleHeaderShadow();
    setupSmoothScroll();
    
    // 窗口大小变化时重新检查
    window.addEventListener('resize', function() {
        setupMobileNavigation();
    });
}); 