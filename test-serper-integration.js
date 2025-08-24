const axios = require('axios');
require('dotenv').config();

let data = JSON.stringify({
  "q": "real estate industry trends 2024 best practices"
});

let config = {
  method: 'post',
  maxBodyLength: Infinity,
  url: 'https://google.serper.dev/search',
  headers: { 
    'X-API-KEY': process.env.SERPER_API_KEY || '', // Add your API key here
    'Content-Type': 'application/json'
  },
  data : data
};

async function makeRequest() {
  try {
    console.log('Testing Serper API for industry data...');
    const response = await axios.request(config);
    
    console.log('✅ Serper API Response:');
    console.log('Total Results:', response.data.searchInformation?.totalResults);
    console.log('Search Time:', response.data.searchInformation?.searchTime);
    
    if (response.data.organic) {
      console.log('\n📊 Top Industry Results:');
      response.data.organic.slice(0, 3).forEach((result, index) => {
        console.log(`\n${index + 1}. ${result.title}`);
        console.log(`   ${result.snippet}`);
        console.log(`   🔗 ${result.link}`);
      });
    }
    
    if (response.data.answerBox) {
      console.log('\n💡 Answer Box:', response.data.answerBox.answer);
    }
    
    return response.data;
  }
  catch (error) {
    console.log('❌ Serper API Error:', error.response?.data || error.message);
    return null;
  }
}

// Test with different industry queries
async function testIndustryQueries() {
  const industries = [
    "real estate industry trends 2024",
    "healthcare industry best practices 2024", 
    "restaurant industry regulations 2024"
  ];
  
  for (const query of industries) {
    console.log(`\n🔍 Testing: ${query}`);
    config.data = JSON.stringify({ q: query });
    await makeRequest();
    console.log('---'.repeat(20));
  }
}

// Run the test
if (require.main === module) {
  makeRequest();
  // Uncomment to test multiple industries:
  // testIndustryQueries();
}

module.exports = { makeRequest, testIndustryQueries };