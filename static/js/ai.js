document.addEventListener('DOMContentLoaded', function() {
    const chatMessages = document.getElementById('chatMessages');
    const userInput = document.getElementById('userInput');
    const sendButton = document.getElementById('sendButton');
    const tipButtons = document.querySelectorAll('.tip-btn');
    
    // 存储聊天历史
    let chatHistory = [];
    
    // 默认AI头像
    const aiAvatar = '/static/images/plant-ai-avatar.png';
    // 默认用户头像
    const userAvatar = '/static/images/user-avatar.png';
    
    // 发送消息函数
    const sendMessage = async (message) => {
        if (!message.trim()) return;
        
        // 添加用户消息到聊天窗口
        addMessageToChat('user', message);
        
        // 清空输入框
        userInput.value = '';
        
        // 显示AI正在输入指示
        const typingIndicator = addTypingIndicator();
        
        try {
            // 发送请求到后端
            const response = await fetch('/api/ai_qa', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: message,
                    history: chatHistory
                }),
            });
            
            const data = await response.json();
            
            // 移除输入指示器
            if (typingIndicator) {
                typingIndicator.remove();
            }
            
            // 添加AI回复到聊天窗口
            if (data && data.response) {
                addMessageToChat('ai', data.response);
            } else {
                addMessageToChat('ai', '抱歉，我无法处理您的请求，请稍后再试。');
            }
        } catch (error) {
            console.error('发送消息出错:', error);
            
            // 移除输入指示器
            if (typingIndicator) {
                typingIndicator.remove();
            }
            
            // 添加错误消息
            addMessageToChat('ai', '抱歉，发生了一些技术问题，请稍后再试。');
        }
    };
    
    // 添加消息到聊天窗口
    const addMessageToChat = (sender, text) => {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'message-avatar';
        
        const avatarImg = document.createElement('img');
        avatarImg.src = sender === 'ai' ? aiAvatar : userAvatar;
        avatarImg.alt = sender === 'ai' ? 'AI' : '用户';
        
        avatarDiv.appendChild(avatarImg);
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        
        // 支持简单的Markdown格式：加粗和列表
        let formattedText = text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n- /g, '<br>• ');
            
        // 将换行符转换为<br>标签
        formattedText = formattedText.replace(/\n/g, '<br>');
        
        contentDiv.innerHTML = `<p>${formattedText}</p>`;
        
        messageDiv.appendChild(avatarDiv);
        messageDiv.appendChild(contentDiv);
        
        chatMessages.appendChild(messageDiv);
        
        // 滚动到底部
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        // 更新聊天历史
        chatHistory.push({
            sender: sender,
            text: text
        });
    };
    
    // 添加"正在输入"指示器
    const addTypingIndicator = () => {
        const indicatorDiv = document.createElement('div');
        indicatorDiv.className = 'message ai-message typing-indicator';
        
        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'message-avatar';
        
        const avatarImg = document.createElement('img');
        avatarImg.src = aiAvatar;
        avatarImg.alt = 'AI';
        
        avatarDiv.appendChild(avatarImg);
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
        
        indicatorDiv.appendChild(avatarDiv);
        indicatorDiv.appendChild(contentDiv);
        
        chatMessages.appendChild(indicatorDiv);
        
        // 滚动到底部
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        return indicatorDiv;
    };
    
    // 发送按钮点击事件
    sendButton.addEventListener('click', () => {
        const message = userInput.value;
        sendMessage(message);
    });
    
    // 输入框回车事件
    userInput.addEventListener('keydown', (e) => {
        // 如果按下Enter键并且没有按住Shift键
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); // 阻止默认行为（换行）
            const message = userInput.value;
            sendMessage(message);
        }
    });
    
    // 示例问题按钮点击事件
    tipButtons.forEach(button => {
        button.addEventListener('click', () => {
            const question = button.getAttribute('data-question');
            userInput.value = question;
            sendMessage(question);
        });
    });
    
    // 调整文本区域高度
    userInput.addEventListener('input', function() {
        this.style.height = 'auto';
        const newHeight = Math.min(this.scrollHeight, 120); // 最大高度为120px
        this.style.height = newHeight + 'px';
    });
});
