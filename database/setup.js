#!/usr/bin/env node

/**
 * Database Setup Script for Multi-Niche Chatbot SaaS
 * This script applies the database schema to Supabase
 */

import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ Missing Supabase credentials!');
    console.error('Please set SUPABASE_URL and SUPABASE_SERVICE_KEY in your .env file');
    process.exit(1);
}

// Initialize Supabase client with service key for admin operations
const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function setupDatabase() {
    try {
        console.log('🚀 Starting database setup...');
        
        // Read the schema file
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        
        console.log('📄 Schema file loaded successfully');
        
        // Split schema into individual statements
        const statements = schema
            .split(';')
            .map(stmt => stmt.trim())
            .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
        
        console.log(`📊 Found ${statements.length} SQL statements to execute`);
        
        // Execute each statement
        for (let i = 0; i < statements.length; i++) {
            const statement = statements[i];
            
            try {
                console.log(`⏳ Executing statement ${i + 1}/${statements.length}...`);
                
                const { error } = await supabase.rpc('exec_sql', {
                    sql: statement + ';'
                });
                
                if (error) {
                    console.warn(`⚠️ Warning on statement ${i + 1}:`, error.message);
                    // Don't exit on warnings, some statements might already exist
                } else {
                    console.log(`✅ Statement ${i + 1} executed successfully`);
                }
                
            } catch (statementError) {
                console.warn(`⚠️ Error on statement ${i + 1}:`, statementError.message);
                // Continue with next statement
            }
        }
        
        console.log('🎉 Database setup completed!');
        
        // Verify tables were created
        await verifySetup();
        
    } catch (error) {
        console.error('❌ Database setup failed:', error.message);
        process.exit(1);
    }
}

async function verifySetup() {
    try {
        console.log('🔍 Verifying database setup...');
        
        // Check if main tables exist
        const tables = [
            'profiles',
            'teams', 
            'chatbots',
            'kb_docs',
            'conversations',
            'bookings',
            'subscriptions',
            'api_usage_tracking'
        ];
        
        for (const table of tables) {
            const { data, error } = await supabase
                .from(table)
                .select('*')
                .limit(1);
            
            if (error) {
                console.error(`❌ Table '${table}' verification failed:`, error.message);
            } else {
                console.log(`✅ Table '${table}' is accessible`);
            }
        }
        
        console.log('✅ Database verification completed!');
        
    } catch (error) {
        console.error('❌ Database verification failed:', error.message);
    }
}

// Alternative method using direct SQL execution
async function setupDatabaseDirect() {
    try {
        console.log('🚀 Starting direct database setup...');
        
        // Read the schema file
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');
        
        console.log('📄 Schema file loaded successfully');
        
        // Execute the entire schema at once
        const { data, error } = await supabase.rpc('exec_sql', {
            sql: schema
        });
        
        if (error) {
            console.error('❌ Schema execution failed:', error);
            process.exit(1);
        }
        
        console.log('✅ Schema executed successfully');
        console.log('🎉 Database setup completed!');
        
        // Verify tables were created
        await verifySetup();
        
    } catch (error) {
        console.error('❌ Database setup failed:', error.message);
        process.exit(1);
    }
}

// Manual setup instructions
function printManualSetup() {
    console.log(`
📝 MANUAL SETUP INSTRUCTIONS:

If the automated setup fails, you can manually set up the database:

1. Go to your Supabase dashboard: ${supabaseUrl}
2. Navigate to SQL Editor
3. Copy the contents of database/schema.sql
4. Paste and execute in the SQL Editor

This will create all necessary tables, indexes, RLS policies, and functions.

Alternatively, you can run:
node database/setup.js direct

`);
}

// Main execution
if (import.meta.url === `file://${process.argv[1]}`) {
    const method = process.argv[2];
    
    console.log('🔧 Multi-Niche Chatbot SaaS - Database Setup');
    console.log('============================================');
    
    if (method === 'direct') {
        setupDatabaseDirect();
    } else if (method === 'manual') {
        printManualSetup();
    } else {
        setupDatabase();
    }
}

export {
    setupDatabase,
    setupDatabaseDirect,
    verifySetup
};