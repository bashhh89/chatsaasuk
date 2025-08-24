require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

console.log('Testing Supabase connection...');
console.log('URL:', process.env.SUPABASE_URL);
console.log('Anon Key (first 20 chars):', process.env.SUPABASE_ANON_KEY?.substring(0, 20) + '...');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

async function testConnection() {
  try {
    console.log('\n1. Testing basic connection...');
    const { data, error } = await supabase.from('users').select('count', { count: 'exact', head: true });
    
    if (error) {
      console.error('❌ Connection error:', error.message);
      console.error('Error details:', error);
    } else {
      console.log('✅ Connection successful!');
      console.log('Table access test passed');
    }
  } catch (err) {
    console.error('❌ Unexpected error:', err.message);
  }

  try {
    console.log('\n2. Testing auth endpoint...');
    const { data, error } = await supabase.auth.getSession();
    
    if (error) {
      console.error('❌ Auth error:', error.message);
    } else {
      console.log('✅ Auth endpoint accessible');
      console.log('Session data:', data);
    }
  } catch (err) {
    console.error('❌ Auth unexpected error:', err.message);
  }
}

testConnection();