#!/usr/bin/env node

/**
 * Test OpenRouter Direct Connection (Bypass LiteLLM for now)
 * This will help us verify if we should route directly to OpenRouter
 * or fix the LiteLLM authentication
 */

require('dotenv').config();

const OPENROUTER_URL = 'https://openrouter.ai/api/v1';
const OPENROUTER_KEY = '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';

async function testOpenRouterDirect() {
    console.log('🧪 Testing Direct OpenRouter Connection');
    console.log('=====================================');
    console.log(`URL: ${OPENROUTER_URL}`);
    console.log(`Key: ${OPENROUTER_KEY.substring(0, 20)}...`);
    console.log('');

    try {
        // Test 1: Model list
        console.log('1️⃣ Testing available models...');
        const modelsResponse = await fetch(`${OPENROUTER_URL}/models`, {
            headers: {
                'Authorization': `Bearer ${OPENROUTER_KEY}`,
                'HTTP-Referer': 'http://localhost:3001', // Required by OpenRouter
                'X-Title': 'Multi-Niche Chatbot SaaS' // Required by OpenRouter
            }
        });

        if (modelsResponse.ok) {
            const models = await modelsResponse.json();
            console.log('✅ Available free models:');
            const freeModels = models.data.filter(model => 
                model.id.includes('free') || 
                model.pricing?.prompt === '0' ||
                model.id.includes('deepseek') ||
                model.id.includes('glm')
            );
            freeModels.slice(0, 5).forEach(model => {
                console.log(`   - ${model.id} (${model.pricing?.prompt || 'free'})`);
            });
        } else {
            console.log('❌ Models list failed:', modelsResponse.status);
            const errorText = await modelsResponse.text();
            console.log('   Error:', errorText);
        }

        // Test 2: Chat completion with free model
        console.log('\n2️⃣ Testing chat completion with deepseek free model...');
        const chatPayload = {
            model: 'deepseek/deepseek-r1-0528:free',
            messages: [
                {
                    role: 'user',
                    content: 'Hello! This is a test for a multi-niche chatbot SaaS. Please respond with "OpenRouter direct connection successful!"'
                }
            ],
            max_tokens: 50
        };

        const chatResponse = await fetch(`${OPENROUTER_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${OPENROUTER_KEY}`,
                'HTTP-Referer': 'http://localhost:3001',
                'X-Title': 'Multi-Niche Chatbot SaaS'
            },
            body: JSON.stringify(chatPayload)
        });

        if (chatResponse.ok) {
            const data = await chatResponse.json();
            console.log('✅ Chat completion successful!');
            console.log('📝 Response:', data.choices[0].message.content);
            console.log('💰 Usage:', data.usage);
            
            // Calculate cost (should be free)
            if (data.usage) {
                console.log(`🎯 Tokens used: ${data.usage.total_tokens}`);
                console.log('💸 Cost: FREE (using free tier model)');
            }
        } else {
            console.log('❌ Chat completion failed:', chatResponse.status);
            const errorText = await chatResponse.text();
            console.log('   Error:', errorText);
            
            // Try fallback model
            console.log('\n🔄 Trying fallback model...');
            const fallbackPayload = { ...chatPayload, model: 'z-ai/glm-4.5-air:free' };
            
            const fallbackResponse = await fetch(`${OPENROUTER_URL}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENROUTER_KEY}`,
                    'HTTP-Referer': 'http://localhost:3001',
                    'X-Title': 'Multi-Niche Chatbot SaaS'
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

        console.log('\n🎯 RECOMMENDATION:');
        console.log('If OpenRouter direct works, we can:');
        console.log('1. Use OpenRouter directly for faster setup');
        console.log('2. Add our own usage tracking layer');
        console.log('3. Keep LiteLLM for future advanced features');

    } catch (error) {
        console.error('❌ Connection test failed:', error.message);
    }
}

// Run the test
if (require.main === module) {
    testOpenRouterDirect();
}

module.exports = { testOpenRouterDirect };