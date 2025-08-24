/**
 * Test Website Scraper Functionality
 * Tests both URL preprocessing and API endpoint
 */

async function testWebsiteScraper() {
  const testUrls = [
    'github.com',
    'https://github.com',
    'openai.com',
    'supabase.com'
  ];

  console.log('🧪 Testing Website Scraper...\n');

  for (const url of testUrls) {
    console.log(`Testing URL: ${url}`);
    try {
      const response = await fetch('http://localhost:3001/api/scrape-website', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url })
      });

      const result = await response.json();
      
      if (response.ok) {
        console.log('✅ Success:', {
          companyName: result.data.companyName,
          industry: result.data.industry,
          confidence: result.data.confidence
        });
      } else {
        console.log('❌ Error:', result.error);
      }
    } catch (error) {
      console.log('❌ Network Error:', error.message);
    }
    console.log('---\n');
  }
}

// Run the test
testWebsiteScraper().catch(console.error);