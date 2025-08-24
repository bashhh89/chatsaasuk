#!/usr/bin/env node

/**
 * Test LiteLLM Connection to EasyPanel Instance
 * Verifies that our configuration works with your deployed LiteLLM
 */

require('dotenv').config();

const LITELLM_URL = 'https://ahmad-litellm-app.w5oak9.easypanel.host';
const LITELLM_KEY = '4a3209791eb1a781bd341226bb374cf356ee0d846d0f530381e21106adbaf164';

async function testLiteLLMConnection() {
    console.log('🧪 Testing LiteLLM Connection');
    console.log('================================');
    console.log(`URL: ${LITELLM_URL}`);
    console.log(`Key: ${LITELLM_KEY.substring(0, 10)}...`);
    console.log('');

    try {
        // Test 1: Health check
        console.log('1️⃣ Testing health endpoint...');
        const healthResponse = await fetch(`${LITELLM_URL}/health`);
        
        if (healthResponse.ok) {
            console.log('✅ Health check passed');
        } else {
            console.log('❌ Health check failed:', healthResponse.status);
        }

        // Test 2: Model list
        console.log('\n2️⃣ Testing model list...');
        const modelsResponse = await fetch(`${LITELLM_URL}/models`, {
            headers: {
                'Authorization': `Bearer ${LITELLM_KEY}`
            }
        });

        if (modelsResponse.ok) {
            const models = await modelsResponse.json();
            console.log('✅ Available models:');
            if (models.data) {
                models.data.forEach(model => {
                    console.log(`   - ${model.id || model.model}`);
                });
            } else {
                console.log('   - No models found in response');
            }
        } else {
            console.log('❌ Models list failed:', modelsResponse.status);
            const errorText = await modelsResponse.text();
            console.log('   Error:', errorText);
        }

        // Test 3: Chat completion with glm-4.5-flash (the model you mentioned)
        console.log('\n3️⃣ Testing chat completion with glm-4.5-flash...');
        const chatPayload = {
            model: 'glm-4.5-flash',
            messages: [
                {
                    role: 'user',
                    content: 'Hello! This is a test from the chatbot SaaS platform. Please respond with "LiteLLM connection successful!"'
                }
            ],
            max_tokens: 50
        };

        const chatResponse = await fetch(`${LITELLM_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${LITELLM_KEY}`
            },
            body: JSON.stringify(chatPayload)
        });

        if (chatResponse.ok) {
            const data = await chatResponse.json();
            console.log('✅ Chat completion successful!');
            console.log('📝 Response:', data.choices[0].message.content);
            console.log('💰 Usage:', data.usage);
            
            if (data.usage && data.usage.total_tokens) {
                console.log(`🎯 Tokens used: ${data.usage.total_tokens}`);
            }
        } else {
            console.log('❌ Chat completion failed:', chatResponse.status);
            const errorText = await chatResponse.text();
            console.log('   Error:', errorText);
            
            // Try with a more generic model name
            console.log('\n🔄 Trying with generic model name...');
            const fallbackPayload = { ...chatPayload, model: 'gpt-3.5-turbo' };
            
            const fallbackResponse = await fetch(`${LITELLM_URL}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${LITELLM_KEY}`
                },
                body: JSON.stringify(fallbackPayload)
            });
            
            if (fallbackResponse.ok) {
                const fallbackData = await fallbackResponse.json();
                console.log('✅ Fallback model successful!');
                console.log('📝 Response:', fallbackData.choices[0].message.content);
            } else {
                console.log('❌ Fallback also failed:', fallbackResponse.status);
            }
        }

    } catch (error) {
        console.error('❌ Connection test failed:', error.message);
    }
}

// Run the test
if (require.main === module) {
    testLiteLLMConnection();
}

module.exports = { testLiteLLMConnection };