#!/usr/bin/env node

/**
 * LiteLLM Proxy Server Setup for Multi-Niche Chatbot SaaS
 * Handles multi-provider AI routing with cost management and caching
 */

require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

// Configuration
const LITELLM_PORT = 4000;
const CONFIG_FILE = path.join(__dirname, 'litellm_config.yaml');

// Supabase client for usage tracking
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
);

class LiteLLMManager {
    constructor() {
        this.process = null;
        this.isRunning = false;
    }

    async validateConfig() {
        console.log('🔍 Validating LiteLLM configuration...');
        
        const required = [
            'OPENROUTER_API_KEY',
            'LITELLM_MASTER_KEY',
            'LITELLM_DATABASE_URL',
            'SUPABASE_URL',
            'SUPABASE_SERVICE_KEY'
        ];

        const missing = required.filter(key => !process.env[key]);
        
        if (missing.length > 0) {
            throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
        }

        if (!fs.existsSync(CONFIG_FILE)) {
            throw new Error(`Configuration file not found: ${CONFIG_FILE}`);
        }

        console.log('✅ Configuration validated');
    }

    async setupDatabase() {
        console.log('📊 Setting up LiteLLM database tables...');
        
        try {
            // Create LiteLLM specific tables if they don't exist
            const createTablesSQL = `
                -- LiteLLM Budget tracking table
                CREATE TABLE IF NOT EXISTS litellm_budgettable (
                    user_id TEXT PRIMARY KEY,
                    max_budget FLOAT,
                    spend FLOAT DEFAULT 0,
                    time_period TEXT,
                    budget_duration TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );

                -- LiteLLM User table for API keys
                CREATE TABLE IF NOT EXISTS litellm_usertable (
                    user_id TEXT PRIMARY KEY,
                    api_key TEXT UNIQUE,
                    spend FLOAT DEFAULT 0,
                    max_budget FLOAT,
                    models TEXT[],
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );

                -- Indexes for performance
                CREATE INDEX IF NOT EXISTS idx_litellm_budget_user_id ON litellm_budgettable(user_id);
                CREATE INDEX IF NOT EXISTS idx_litellm_user_api_key ON litellm_usertable(api_key);
            `;

            const { error } = await supabase.rpc('exec_sql', { sql: createTablesSQL });
            
            if (error) {
                console.warn('⚠️ Database setup warning:', error.message);
            } else {
                console.log('✅ LiteLLM database tables created');
            }
            
        } catch (error) {
            console.warn('⚠️ Database setup warning:', error.message);
        }
    }

    async startProxy() {
        if (this.isRunning) {
            console.log('⚠️ LiteLLM proxy is already running');
            return;
        }

        console.log('🚀 Starting LiteLLM proxy server...');
        
        try {
            await this.validateConfig();
            await this.setupDatabase();
            
            // Start LiteLLM proxy with our configuration
            this.process = spawn('litellm', [
                '--config', CONFIG_FILE,
                '--port', LITELLM_PORT.toString(),
                '--num_workers', '4',
                '--detailed_debug'
            ], {
                stdio: 'inherit',
                env: {
                    ...process.env,
                    LITELLM_LOG: 'INFO'
                }
            });

            this.process.on('spawn', () => {
                this.isRunning = true;
                console.log(`✅ LiteLLM proxy started on port ${LITELLM_PORT}`);
                console.log(`📡 Proxy URL: http://localhost:${LITELLM_PORT}`);
                console.log(`🔑 Use Master Key: ${process.env.LITELLM_MASTER_KEY}`);
            });

            this.process.on('error', (error) => {
                console.error('❌ Failed to start LiteLLM proxy:', error.message);
                this.isRunning = false;
            });

            this.process.on('exit', (code) => {
                this.isRunning = false;
                if (code !== 0) {
                    console.error(`❌ LiteLLM proxy exited with code ${code}`);
                } else {
                    console.log('🛑 LiteLLM proxy stopped');
                }
            });

        } catch (error) {
            console.error('❌ Failed to start LiteLLM proxy:', error.message);
            throw error;
        }
    }

    async stopProxy() {
        if (!this.isRunning || !this.process) {
            console.log('⚠️ LiteLLM proxy is not running');
            return;
        }

        console.log('🛑 Stopping LiteLLM proxy...');
        this.process.kill('SIGTERM');
        
        // Wait for graceful shutdown
        return new Promise((resolve) => {
            this.process.on('exit', () => {
                this.isRunning = false;
                console.log('✅ LiteLLM proxy stopped');
                resolve();
            });
        });
    }

    async testConnection() {
        console.log('🧪 Testing LiteLLM proxy connection...');
        
        try {
            const response = await fetch(`http://localhost:${LITELLM_PORT}/health`);
            
            if (response.ok) {
                console.log('✅ LiteLLM proxy is healthy');
                return true;
            } else {
                console.error('❌ LiteLLM proxy health check failed');
                return false;
            }
        } catch (error) {
            console.error('❌ Failed to connect to LiteLLM proxy:', error.message);
            return false;
        }
    }

    async testModels() {
        console.log('🧪 Testing model routing...');
        
        try {
            const testPayload = {
                model: 'deepseek-r1',
                messages: [{ role: 'user', content: 'Hello, world!' }],
                max_tokens: 50
            };

            const response = await fetch(`http://localhost:${LITELLM_PORT}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${process.env.LITELLM_MASTER_KEY}`
                },
                body: JSON.stringify(testPayload)
            });

            if (response.ok) {
                const data = await response.json();
                console.log('✅ Model test successful');
                console.log('💬 Response:', data.choices[0].message.content);
                return true;
            } else {
                const errorData = await response.text();
                console.error('❌ Model test failed:', errorData);
                return false;
            }
        } catch (error) {
            console.error('❌ Model test error:', error.message);
            return false;
        }
    }

    async createCustomerBudget(customerId, tier = 'free') {
        console.log(`💰 Creating budget for customer ${customerId} (${tier} tier)`);
        
        const budgetLimits = {
            free: 5.0,
            starter: 25.0,
            pro: 100.0,
            enterprise: 500.0
        };

        const rateLimits = {
            free: { rpm: 20, tpm: 20000 },
            starter: { rpm: 60, tpm: 60000 },
            pro: { rpm: 200, tpm: 200000 },
            enterprise: { rpm: 1000, tpm: 1000000 }
        };

        try {
            // Insert into LiteLLM budget table
            const { error } = await supabase
                .from('litellm_budgettable')
                .upsert({
                    user_id: customerId,
                    max_budget: budgetLimits[tier] || budgetLimits.free,
                    spend: 0,
                    time_period: '1mo',
                    budget_duration: 'monthly'
                });

            if (error) {
                console.error('❌ Failed to create customer budget:', error.message);
                return false;
            }

            console.log(`✅ Budget created: $${budgetLimits[tier]}/month for ${customerId}`);
            return true;
            
        } catch (error) {
            console.error('❌ Budget creation error:', error.message);
            return false;
        }
    }
}

// Install LiteLLM if not available
async function ensureLiteLLMInstalled() {
    try {
        const { spawn } = require('child_process');
        
        // Check if litellm is installed
        const checkProcess = spawn('litellm', ['--version'], { stdio: 'pipe' });
        
        return new Promise((resolve) => {
            checkProcess.on('error', () => {
                console.log('📦 Installing LiteLLM...');
                
                // Install litellm
                const installProcess = spawn('pip', ['install', 'litellm[proxy]'], { stdio: 'inherit' });
                
                installProcess.on('close', (code) => {
                    if (code === 0) {
                        console.log('✅ LiteLLM installed successfully');
                        resolve(true);
                    } else {
                        console.error('❌ Failed to install LiteLLM');
                        resolve(false);
                    }
                });
            });
            
            checkProcess.on('close', (code) => {
                if (code === 0) {
                    console.log('✅ LiteLLM is already installed');
                    resolve(true);
                } else {
                    console.log('📦 Installing LiteLLM...');
                    // Installation logic here
                }
            });
        });
    } catch (error) {
        console.error('❌ Error checking LiteLLM installation:', error.message);
        return false;
    }
}

// Main execution
if (require.main === module) {
    const manager = new LiteLLMManager();
    const command = process.argv[2];

    console.log('🔧 LiteLLM Proxy Manager for Multi-Niche Chatbot SaaS');
    console.log('================================================');

    switch (command) {
        case 'start':
            ensureLiteLLMInstalled().then(async (installed) => {
                if (installed) {
                    await manager.startProxy();
                } else {
                    console.error('❌ Cannot start proxy: LiteLLM not installed');
                    process.exit(1);
                }
            });
            break;

        case 'stop':
            manager.stopProxy();
            break;

        case 'test':
            setTimeout(async () => {
                const healthy = await manager.testConnection();
                if (healthy) {
                    await manager.testModels();
                }
            }, 2000);
            break;

        case 'install':
            ensureLiteLLMInstalled();
            break;

        default:
            console.log(`
Usage: node litellm-setup.js [command]

Commands:
  start     Start the LiteLLM proxy server
  stop      Stop the LiteLLM proxy server  
  test      Test proxy connection and models
  install   Install LiteLLM dependencies

Examples:
  node litellm-setup.js start
  node litellm-setup.js test
            `);
            break;
    }
}

module.exports = { LiteLLMManager, ensureLiteLLMInstalled };