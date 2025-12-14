document.addEventListener('DOMContentLoaded', function() {
    // 添加滚动淡入效果
    const sections = document.querySelectorAll('.about-section');
    sections.forEach(section => {
        section.classList.add('fade-in-section');
    });
    
    // 检查元素是否在视口中
    function checkIfInView() {
        const sections = document.querySelectorAll('.fade-in-section');
        sections.forEach(section => {
            // 获取元素相对于视口的位置
            const rect = section.getBoundingClientRect();
            
            // 如果元素在视口内（或部分在视口内）
            if (rect.top <= window.innerHeight * 0.85) {
                section.classList.add('is-visible');
            }
        });
    }
    
    // 初始检查
    checkIfInView();
    
    // 滚动时检查
    window.addEventListener('scroll', checkIfInView);
    
    // 表单验证
    const contactForm = document.querySelector('.contact-form form');
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            // 获取表单字段
            const nameInput = document.getElementById('name');
            const emailInput = document.getElementById('email');
            const messageInput = document.getElementById('message');
            
            // 简单验证
            let isValid = true;
            
            if (nameInput.value.trim() === '') {
                showError(nameInput, '请输入您的姓名');
                isValid = false;
            } else {
                clearError(nameInput);
            }
            
            if (emailInput.value.trim() === '') {
                showError(emailInput, '请输入您的电子邮箱');
                isValid = false;
            } else if (!isValidEmail(emailInput.value)) {
                showError(emailInput, '请输入有效的电子邮箱地址');
                isValid = false;
            } else {
                clearError(emailInput);
            }
            
            if (messageInput.value.trim() === '') {
                showError(messageInput, '请输入留言内容');
                isValid = false;
            } else {
                clearError(messageInput);
            }
            
            // 如果验证通过，提交表单数据
            if (isValid) {
                // 创建FormData对象
                const formData = new FormData(contactForm);
                
                // 转换为JSON格式
                const formDataJson = {};
                formData.forEach((value, key) => {
                    formDataJson[key] = value;
                });
                
                // 提交数据
                fetch('/api/feedback', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formDataJson)
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        // 显示成功消息
                        showSuccessMessage('感谢您的反馈！我们会尽快回复您。');
                        
                        // 清空表单
                        contactForm.reset();
                    } else {
                        showErrorMessage('提交失败: ' + (data.error || '未知错误'));
                    }
                })
                .catch(error => {
                    showErrorMessage('提交失败: ' + error.message);
                });
            }
        });
    }
    
    // 辅助函数: 显示表单字段错误
    function showError(input, message) {
        // 清除可能存在的旧错误消息
        clearError(input);
        
        // 创建错误消息元素
        const errorMessage = document.createElement('div');
        errorMessage.className = 'error-message';
        errorMessage.style.color = 'red';
        errorMessage.style.fontSize = '0.85rem';
        errorMessage.style.marginTop = '0.25rem';
        errorMessage.textContent = message;
        
        // 在输入框后添加错误消息
        input.parentNode.appendChild(errorMessage);
        
        // 添加错误样式到输入框
        input.style.borderColor = 'red';
    }
    
    // 辅助函数: 清除表单字段错误
    function clearError(input) {
        // 移除错误消息
        const errorMessage = input.parentNode.querySelector('.error-message');
        if (errorMessage) {
            errorMessage.remove();
        }
        
        // 重置输入框样式
        input.style.borderColor = '';
    }
    
    // 辅助函数: 验证邮箱格式
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
    
    // 辅助函数: 显示成功消息
    function showSuccessMessage(message) {
        showMessage(message, 'success');
    }
    
    // 辅助函数: 显示错误消息
    function showErrorMessage(message) {
        showMessage(message, 'error');
    }
    
    // 辅助函数: 显示消息
    function showMessage(message, type) {
        const contactForm = document.querySelector('.contact-form');
        
        // 创建消息元素
        const messageElement = document.createElement('div');
        messageElement.className = `form-message ${type}`;
        messageElement.textContent = message;
        
        // 设置样式
        messageElement.style.padding = '0.75rem 1rem';
        messageElement.style.marginBottom = '1.5rem';
        messageElement.style.borderRadius = '4px';
        messageElement.style.fontWeight = '500';
        
        if (type === 'success') {
            messageElement.style.backgroundColor = 'rgba(40, 167, 69, 0.1)';
            messageElement.style.color = '#28a745';
            messageElement.style.border = '1px solid rgba(40, 167, 69, 0.2)';
        } else {
            messageElement.style.backgroundColor = 'rgba(220, 53, 69, 0.1)';
            messageElement.style.color = '#dc3545';
            messageElement.style.border = '1px solid rgba(220, 53, 69, 0.2)';
        }
        
        // 移除已有的消息
        const existingMessage = contactForm.querySelector('.form-message');
        if (existingMessage) {
            existingMessage.remove();
        }
        
        // 添加消息到表单前
        contactForm.insertBefore(messageElement, contactForm.firstChild);
        
        // 自动消失
        setTimeout(() => {
            messageElement.style.opacity = '0';
            messageElement.style.transition = 'opacity 0.5s ease';
            
            setTimeout(() => {
                messageElement.remove();
            }, 500);
        }, 5000);
    }
    
    // 添加平滑滚动效果
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            
            const targetId = this.getAttribute('href');
            const targetElement = document.querySelector(targetId);
            
            if (targetElement) {
                window.scrollTo({
                    top: targetElement.offsetTop - 80, // 减去头部高度
                    behavior: 'smooth'
                });
            }
        });
    });
});
