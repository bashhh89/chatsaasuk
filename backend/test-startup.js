// Test backend startup
console.log('🔍 Testing backend startup...');

try {
  require('dotenv').config({ path: '../.env' });
  console.log('✅ Environment loaded');
  console.log('📍 SUPABASE_URL:', process.env.SUPABASE_URL ? 'Present' : 'Missing');
  console.log('📍 OPENROUTER_API_KEY:', process.env.OPENROUTER_API_KEY ? 'Present' : 'Missing');
  console.log('📍 STRIPE_SECRET_KEY:', process.env.STRIPE_SECRET_KEY ? 'Present' : 'Missing');
  
  const express = require('express');
  console.log('✅ Express loaded');
  
  const { createClient } = require('@supabase/supabase-js');
  console.log('✅ Supabase client loaded');
  
  // Test Supabase connection
  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  );
  console.log('✅ Supabase client created');
  
  // Test simple server
  const app = express();
  const PORT = 3001;
  
  app.get('/test', (req, res) => {
    res.json({ status: 'ok', message: 'Backend test successful' });
  });
  
  const server = app.listen(PORT, () => {
    console.log(`✅ Test server running on port ${PORT}`);
    console.log('🧪 Test: http://localhost:3001/test');
    
    // Test the endpoint
    setTimeout(async () => {
      try {
        const response = await fetch('http://localhost:3001/test');
        const data = await response.json();
        console.log('✅ Self-test passed:', data);
        server.close();
        process.exit(0);
      } catch (error) {
        console.error('❌ Self-test failed:', error.message);
        server.close();
        process.exit(1);
      }
    }, 1000);
  });
  
  server.on('error', (error) => {
    console.error('❌ Server error:', error.message);
    process.exit(1);
  });
  
} catch (error) {
  console.error('❌ Startup error:', error.message);
  console.error('Stack:', error.stack);
  process.exit(1);
}