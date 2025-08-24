/**
 * ChatBot SaaS Embeddable Widget Script
 * This script creates and manages the chat widget on client websites
 */

(function() {
  'use strict';
  
  // Prevent multiple initializations
  if (window.ChatBotWidget) {
    return;
  }

  // Widget configuration
  const DEFAULT_CONFIG = {
    apiUrl: 'http://localhost:3001',
    position: 'bottom-right',
    primaryColor: '#3B82F6',
    welcomeMessage: 'Hi! How can I help you today?',
    placeholder: 'Type your message...',
    showBranding: true,
    autoOpen: false,
    minimized: true,
    enableBooking: false
  };

  // Widget state management
  let widgetInstance = null;
  let widgetConfig = {};

  // Utility functions
  function createElement(tag, attributes = {}, styles = {}) {
    const element = document.createElement(tag);
    Object.assign(element, attributes);
    Object.assign(element.style, styles);
    return element;
  }

  function createSVGIcon(pathData, size = 20) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    
    return svg;
  }

  // Icons
  const ICONS = {
    chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
    send: 'M22 2L11 13l-3-3 11-11z M22 2l-7 20-4-9-9-4 20-7z',
    close: 'M18 6L6 18M6 6l12 12',
    minimize: 'M6 9l6 6 6-6',
    phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z'
  };

  // Message management
  class MessageManager {
    constructor() {
      this.messages = [];
      this.messageId = 1;
    }

    addMessage(content, role = 'user') {
      const message = {
        id: this.messageId++,
        content,
        role,
        timestamp: new Date()
      };
      this.messages.push(message);
      return message;
    }

    getMessages() {
      return this.messages;
    }

    clear() {
      this.messages = [];
      this.messageId = 1;
    }
  }

  // API communication
  class ChatAPI {
    constructor(config) {
      this.config = config;
    }

    async sendMessage(messages) {
      try {
        const response = await fetch(`${this.config.apiUrl}/api/teams/${this.config.teamId}/chatbots/${this.config.chatbotId}/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages: messages.map(msg => ({
              role: msg.role,
              content: msg.content
            }))
          })
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || "I'm sorry, I couldn't process your request.";
      } catch (error) {
        console.error('Chat API error:', error);
        throw error;
      }
    }
  }

  // Main Widget Class
  class ChatBotWidget {
    constructor(config) {
      this.config = { ...DEFAULT_CONFIG, ...config };
      this.messageManager = new MessageManager();
      this.api = new ChatAPI(this.config);
      this.isOpen = this.config.autoOpen;
      this.isMinimized = this.config.minimized && !this.config.autoOpen;
      this.isLoading = false;
      
      this.init();
    }

    init() {
      this.createWidget();
      this.addEventListeners();
      
      // Add welcome message
      if (this.config.welcomeMessage) {
        this.messageManager.addMessage(this.config.welcomeMessage, 'assistant');
        this.updateMessages();
      }
    }

    createWidget() {
      // Create container
      this.container = createElement('div', {
        id: 'chatbot-widget-container'
      }, {
        position: 'fixed',
        [this.config.position.includes('right') ? 'right' : 'left']: '20px',
        bottom: '20px',
        zIndex: '2147483647',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      });

      // Create chat button (minimized state)
      this.chatButton = createElement('button', {
        id: 'chatbot-toggle-button',
        innerHTML: ''
      }, {
        width: '56px',
        height: '56px',
        borderRadius: '50%',
        backgroundColor: this.config.primaryColor,
        border: 'none',
        cursor: 'pointer',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
        display: this.isMinimized ? 'flex' : 'none',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        transition: 'all 0.3s ease'
      });

      this.chatButton.appendChild(createSVGIcon(ICONS.chat, 24));

      // Create chat window
      this.chatWindow = createElement('div', {
        id: 'chatbot-chat-window'
      }, {
        width: '320px',
        height: '400px',
        backgroundColor: 'white',
        borderRadius: '12px',
        boxShadow: '0 8px 28px rgba(0, 0, 0, 0.3)',
        border: '1px solid #e5e7eb',
        display: this.isOpen ? 'flex' : 'none',
        flexDirection: 'column',
        overflow: 'hidden'
      });

      this.createChatHeader();
      this.createChatMessages();
      this.createChatInput();

      // Append to container
      this.container.appendChild(this.chatButton);
      this.container.appendChild(this.chatWindow);

      // Append to body
      document.body.appendChild(this.container);
    }

    createChatHeader() {
      this.header = createElement('div', {}, {
        backgroundColor: this.config.primaryColor,
        color: 'white',
        padding: '16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      });

      const headerInfo = createElement('div');
      const title = createElement('h3', { textContent: 'Chat Support' }, {
        margin: '0',
        fontSize: '14px',
        fontWeight: '600'
      });
      const subtitle = createElement('p', { textContent: "We're here to help!" }, {
        margin: '0',
        fontSize: '12px',
        opacity: '0.9'
      });

      headerInfo.appendChild(title);
      headerInfo.appendChild(subtitle);

      const headerActions = createElement('div', {}, {
        display: 'flex',
        gap: '8px'
      });

      // Booking button
      if (this.config.enableBooking) {
        this.bookingButton = createElement('button', {}, {
          background: 'rgba(255, 255, 255, 0.2)',
          border: 'none',
          borderRadius: '4px',
          color: 'white',
          cursor: 'pointer',
          padding: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        });
        this.bookingButton.appendChild(createSVGIcon(ICONS.phone, 16));
        headerActions.appendChild(this.bookingButton);
      }

      // Minimize button
      this.minimizeButton = createElement('button', {}, {
        background: 'rgba(255, 255, 255, 0.2)',
        border: 'none',
        borderRadius: '4px',
        color: 'white',
        cursor: 'pointer',
        padding: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      });
      this.minimizeButton.appendChild(createSVGIcon(ICONS.minimize, 16));

      // Close button
      this.closeButton = createElement('button', {}, {
        background: 'rgba(255, 255, 255, 0.2)',
        border: 'none',
        borderRadius: '4px',
        color: 'white',
        cursor: 'pointer',
        padding: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      });
      this.closeButton.appendChild(createSVGIcon(ICONS.close, 16));

      headerActions.appendChild(this.minimizeButton);
      headerActions.appendChild(this.closeButton);

      this.header.appendChild(headerInfo);
      this.header.appendChild(headerActions);
      this.chatWindow.appendChild(this.header);
    }

    createChatMessages() {
      this.messagesContainer = createElement('div', {}, {
        flex: '1',
        overflowY: 'auto',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      });

      this.chatWindow.appendChild(this.messagesContainer);
    }

    createChatInput() {
      this.inputContainer = createElement('div', {}, {
        padding: '16px',
        borderTop: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      });

      const inputRow = createElement('div', {}, {
        display: 'flex',
        gap: '8px'
      });

      this.messageInput = createElement('input', {
        type: 'text',
        placeholder: this.config.placeholder
      }, {
        flex: '1',
        padding: '8px 12px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        fontSize: '14px',
        outline: 'none'
      });

      this.sendButton = createElement('button', {}, {
        backgroundColor: this.config.primaryColor,
        color: 'white',
        border: 'none',
        borderRadius: '6px',
        padding: '8px 12px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      });
      this.sendButton.appendChild(createSVGIcon(ICONS.send, 16));

      inputRow.appendChild(this.messageInput);
      inputRow.appendChild(this.sendButton);

      // Branding
      if (this.config.showBranding) {
        const branding = createElement('div', {}, {
          textAlign: 'center'
        });
        branding.innerHTML = `<p style="font-size: 12px; color: #6b7280; margin: 0;">Powered by <a href="https://chatbot-saas.com" target="_blank" style="color: #3b82f6; text-decoration: none;">ChatBot SaaS</a></p>`;
        this.inputContainer.appendChild(branding);
      }

      this.inputContainer.appendChild(inputRow);
      this.chatWindow.appendChild(this.inputContainer);
    }

    addEventListeners() {
      // Toggle chat
      this.chatButton.addEventListener('click', () => this.toggleChat());
      this.minimizeButton.addEventListener('click', () => this.toggleChat());
      this.closeButton.addEventListener('click', () => this.closeChat());

      // Send message
      this.sendButton.addEventListener('click', () => this.sendMessage());
      this.messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          this.sendMessage();
        }
      });

      // Booking
      if (this.bookingButton) {
        this.bookingButton.addEventListener('click', () => this.handleBooking());
      }
    }

    toggleChat() {
      this.isOpen = !this.isOpen;
      this.isMinimized = !this.isOpen;
      
      this.chatWindow.style.display = this.isOpen ? 'flex' : 'none';
      this.chatButton.style.display = this.isMinimized ? 'flex' : 'none';
    }

    closeChat() {
      this.isOpen = false;
      this.isMinimized = true;
      
      this.chatWindow.style.display = 'none';
      this.chatButton.style.display = 'flex';
    }

    async sendMessage() {
      const content = this.messageInput.value.trim();
      if (!content || this.isLoading) return;

      // Add user message
      this.messageManager.addMessage(content, 'user');
      this.messageInput.value = '';
      this.updateMessages();
      this.setLoading(true);

      try {
        // Send to API
        const response = await this.api.sendMessage(this.messageManager.getMessages());
        
        // Add assistant response
        this.messageManager.addMessage(response, 'assistant');
        this.updateMessages();
      } catch (error) {
        // Add error message
        this.messageManager.addMessage("I'm sorry, I'm having trouble connecting right now. Please try again in a moment.", 'assistant');
        this.updateMessages();
      } finally {
        this.setLoading(false);
      }
    }

    setLoading(loading) {
      this.isLoading = loading;
      this.sendButton.disabled = loading;
      this.messageInput.disabled = loading;
      
      if (loading) {
        this.showTypingIndicator();
      } else {
        this.hideTypingIndicator();
      }
    }

    showTypingIndicator() {
      if (this.typingIndicator) return;
      
      this.typingIndicator = createElement('div', {}, {
        display: 'flex',
        justifyContent: 'flex-start',
        marginBottom: '12px'
      });

      const bubble = createElement('div', {}, {
        backgroundColor: '#f3f4f6',
        color: '#374151',
        padding: '12px',
        borderRadius: '12px',
        maxWidth: '240px',
        display: 'flex',
        gap: '4px'
      });

      for (let i = 0; i < 3; i++) {
        const dot = createElement('div', {}, {
          width: '8px',
          height: '8px',
          backgroundColor: '#9ca3af',
          borderRadius: '50%',
          animation: `bounce 1.4s ease-in-out infinite both`,
          animationDelay: `${i * 0.16}s`
        });
        bubble.appendChild(dot);
      }

      this.typingIndicator.appendChild(bubble);
      this.messagesContainer.appendChild(this.typingIndicator);
      this.scrollToBottom();
    }

    hideTypingIndicator() {
      if (this.typingIndicator) {
        this.typingIndicator.remove();
        this.typingIndicator = null;
      }
    }

    updateMessages() {
      // Clear existing messages
      const existingMessages = this.messagesContainer.querySelectorAll('.chat-message');
      existingMessages.forEach(msg => msg.remove());

      // Add all messages
      this.messageManager.getMessages().forEach(message => {
        this.addMessageToDOM(message);
      });

      this.scrollToBottom();
    }

    addMessageToDOM(message) {
      const messageElement = createElement('div', {
        className: 'chat-message'
      }, {
        display: 'flex',
        justifyContent: message.role === 'user' ? 'flex-end' : 'flex-start',
        marginBottom: '12px'
      });

      const bubble = createElement('div', {
        textContent: message.content
      }, {
        backgroundColor: message.role === 'user' ? this.config.primaryColor : '#f3f4f6',
        color: message.role === 'user' ? 'white' : '#374151',
        padding: '12px',
        borderRadius: '12px',
        maxWidth: '240px',
        fontSize: '14px',
        lineHeight: '1.4'
      });

      messageElement.appendChild(bubble);
      this.messagesContainer.appendChild(messageElement);
    }

    scrollToBottom() {
      this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    handleBooking() {
      if (this.config.bookingUrl) {
        window.open(this.config.bookingUrl, '_blank');
      }
    }
  }

  // Auto-initialization
  function initializeWidget() {
    // Get configuration from script tag data attributes
    const scripts = document.querySelectorAll('script[data-chatbot-id]');
    const script = scripts[scripts.length - 1]; // Get the current script

    if (!script) {
      console.error('ChatBot Widget: No script tag with data-chatbot-id found');
      return;
    }

    const config = {
      chatbotId: script.getAttribute('data-chatbot-id'),
      teamId: script.getAttribute('data-team-id'),
      apiUrl: script.getAttribute('data-api-url') || DEFAULT_CONFIG.apiUrl,
      position: script.getAttribute('data-position') || DEFAULT_CONFIG.position,
      primaryColor: script.getAttribute('data-primary-color') || DEFAULT_CONFIG.primaryColor,
      welcomeMessage: script.getAttribute('data-welcome-message') || DEFAULT_CONFIG.welcomeMessage,
      placeholder: script.getAttribute('data-placeholder') || DEFAULT_CONFIG.placeholder,
      showBranding: script.getAttribute('data-show-branding') !== 'false',
      autoOpen: script.getAttribute('data-auto-open') === 'true',
      minimized: script.getAttribute('data-minimized') !== 'false',
      enableBooking: script.getAttribute('data-enable-booking') === 'true',
      bookingUrl: script.getAttribute('data-booking-url')
    };

    if (!config.chatbotId || !config.teamId) {
      console.error('ChatBot Widget: Missing required data-chatbot-id or data-team-id attributes');
      return;
    }

    widgetConfig = config;
    widgetInstance = new ChatBotWidget(config);
  }

  // Add CSS animations
  const style = createElement('style');
  style.textContent = `
    @keyframes bounce {
      0%, 80%, 100% { transform: translateY(0); }
      40% { transform: translateY(-10px); }
    }
  `;
  document.head.appendChild(style);

  // Expose global API
  window.ChatBotWidget = {
    init: initializeWidget,
    show: () => widgetInstance?.toggleChat(),
    hide: () => widgetInstance?.closeChat(),
    getConfig: () => widgetConfig
  };

  // Auto-initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeWidget);
  } else {
    initializeWidget();
  }

})();