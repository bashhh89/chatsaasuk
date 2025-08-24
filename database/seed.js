#!/usr/bin/env node

/**
 * Database Seed Script for Multi-Niche Chatbot SaaS
 * Adds initial data to fix development issues
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

// Configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ Missing Supabase credentials!');
    console.error('Please set SUPABASE_URL and SUPABASE_SERVICE_KEY in your .env file');
    process.exit(1);
}

// Initialize Supabase client with service key
const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function seedDatabase() {
    try {
        console.log('🌱 Starting database seeding...');
        
        // 1. Create a default admin profile
        const adminProfileId = '00000000-0000-0000-0000-000000000001';
        
        console.log('👤 Creating admin profile...');
        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .upsert({
                id: adminProfileId,
                email: 'admin@chatbot-saas.com',
                full_name: 'Admin User',
                role: 'admin',
                onboarding_completed: true
            })
            .select();
        
        if (profileError) {
            console.log('⚠️ Profile creation (may already exist):', profileError.message);
        } else {
            console.log('✅ Admin profile created/updated');
        }
        
        // 2. Create a bypass team for development
        const bypassTeamId = 'bypass-team-123';
        
        console.log('🏢 Creating bypass team...');
        const { data: team, error: teamError } = await supabase
            .from('teams')
            .upsert({
                id: bypassTeamId,
                name: 'Development Team',
                slug: 'dev-team',
                description: 'Default team for development and testing',
                owner_id: adminProfileId,
                subscription_tier: 'enterprise',
                max_chatbots: 999,
                max_monthly_messages: 999999
            })
            .select();
        
        if (teamError) {
            console.log('⚠️ Team creation (may already exist):', teamError.message);
        } else {
            console.log('✅ Bypass team created/updated');
        }
        
        // 3. Add admin to the team
        console.log('👥 Adding admin to team...');
        const { data: membership, error: membershipError } = await supabase
            .from('team_members')
            .upsert({
                team_id: bypassTeamId,
                user_id: adminProfileId,
                role: 'owner'
            })
            .select();
        
        if (membershipError) {
            console.log('⚠️ Membership creation (may already exist):', membershipError.message);
        } else {
            console.log('✅ Team membership created/updated');
        }
        
        // 4. Create sample chatbots
        console.log('🤖 Creating sample chatbots...');
        const sampleChatbots = [
            {
                team_id: bypassTeamId,
                name: 'Real Estate Assistant',
                description: 'AI assistant for real estate inquiries and property information',
                niche: 'real-estate',
                system_prompt: 'You are a helpful real estate assistant. Help customers with property inquiries, scheduling viewings, and providing market information.',
                is_active: true,
                is_trained: true,
                training_status: 'completed'
            },
            {
                team_id: bypassTeamId,
                name: 'Healthcare Support Bot',
                description: 'AI assistant for healthcare appointment scheduling and general information',
                niche: 'healthcare',
                system_prompt: 'You are a healthcare assistant. Help patients with appointment scheduling and provide general health information. Always recommend consulting healthcare professionals for medical advice.',
                is_active: true,
                is_trained: true,
                training_status: 'completed'
            },
            {
                team_id: bypassTeamId,
                name: 'Legal Consultation Bot',
                description: 'AI assistant for legal inquiries and consultation scheduling',
                niche: 'legal',
                system_prompt: 'You are a legal assistant. Help clients understand legal processes and schedule consultations. Always clarify that you provide information only, not legal advice.',
                is_active: true,
                is_trained: false,
                training_status: 'pending'
            }
        ];
        
        for (const chatbot of sampleChatbots) {
            const { data, error } = await supabase
                .from('chatbots')
                .upsert(chatbot)
                .select();
            
            if (error) {
                console.log(`⚠️ Chatbot creation failed for ${chatbot.name}:`, error.message);
            } else {
                console.log(`✅ Chatbot created: ${chatbot.name}`);
            }
        }
        
        // 5. Create sample knowledge base documents
        console.log('📚 Creating sample KB documents...');
        const { data: chatbots } = await supabase
            .from('chatbots')
            .select('id, name')
            .eq('team_id', bypassTeamId)
            .limit(1);
        
        if (chatbots && chatbots.length > 0) {
            const chatbotId = chatbots[0].id;
            
            const sampleDocs = [
                {
                    chatbot_id: chatbotId,
                    filename: 'company-info.txt',
                    original_filename: 'company-info.txt',
                    file_size: 1024,
                    mime_type: 'text/plain',
                    storage_path: '/sample/company-info.txt',
                    content: 'Sample company information for testing purposes.',
                    processing_status: 'completed',
                    chunk_count: 1
                },
                {
                    chatbot_id: chatbotId,
                    filename: 'faq.md',
                    original_filename: 'faq.md',
                    file_size: 2048,
                    mime_type: 'text/markdown',
                    storage_path: '/sample/faq.md',
                    content: '# Frequently Asked Questions\n\n## What services do we offer?\nWe offer comprehensive real estate services...',
                    processing_status: 'completed',
                    chunk_count: 3
                }
            ];
            
            for (const doc of sampleDocs) {
                const { data, error } = await supabase
                    .from('kb_docs')
                    .upsert(doc)
                    .select();
                
                if (error) {
                    console.log(`⚠️ Document creation failed for ${doc.filename}:`, error.message);
                } else {
                    console.log(`✅ Document created: ${doc.filename}`);
                }
            }
        }
        
        // 6. Create sample API usage data
        console.log('📊 Creating sample API usage data...');
        if (chatbots && chatbots.length > 0) {
            const chatbotId = chatbots[0].id;
            
            const sampleUsage = {
                team_id: bypassTeamId,
                chatbot_id: chatbotId,
                provider: 'openrouter',
                model: 'deepseek/deepseek-r1-0528:free',
                endpoint: '/chat/completions',
                prompt_tokens: 150,
                completion_tokens: 75,
                total_tokens: 225,
                cost_usd: 0.0001,
                cached: false,
                response_time_ms: 1200
            };
            
            const { data, error } = await supabase
                .from('api_usage_tracking')
                .upsert(sampleUsage)
                .select();
            
            if (error) {
                console.log('⚠️ API usage creation failed:', error.message);
            } else {
                console.log('✅ Sample API usage data created');
            }
        }
        
        console.log('🎉 Database seeding completed!');
        
        // Verify the data
        await verifySeededData();
        
    } catch (error) {
        console.error('❌ Database seeding failed:', error.message);
        process.exit(1);
    }
}

async function verifySeededData() {
    try {
        console.log('🔍 Verifying seeded data...');
        
        // Check teams
        const { data: teams, error: teamsError } = await supabase
            .from('teams')
            .select('*')
            .eq('id', 'bypass-team-123');
        
        if (teamsError) {
            console.error('❌ Teams verification failed:', teamsError.message);
        } else {
            console.log(`✅ Found ${teams.length} team(s)`);
        }
        
        // Check chatbots
        const { data: chatbots, error: chatbotsError } = await supabase
            .from('chatbots')
            .select('*')
            .eq('team_id', 'bypass-team-123');
        
        if (chatbotsError) {
            console.error('❌ Chatbots verification failed:', chatbotsError.message);
        } else {
            console.log(`✅ Found ${chatbots.length} chatbot(s)`);
        }
        
        // Check documents
        const { data: docs, error: docsError } = await supabase
            .from('kb_docs')
            .select('*');
        
        if (docsError) {
            console.error('❌ Documents verification failed:', docsError.message);
        } else {
            console.log(`✅ Found ${docs.length} document(s)`);
        }
        
        console.log('✅ Data verification completed!');
        
    } catch (error) {
        console.error('❌ Data verification failed:', error.message);
    }
}

// Main execution
if (require.main === module) {
    console.log('🌱 Multi-Niche Chatbot SaaS - Database Seeding');
    console.log('===============================================');
    seedDatabase();
}

module.exports = {
    seedDatabase,
    verifySeededData
};