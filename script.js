// Generate house image URLs and save them in ImageUrl.json
const { createClient } = require('pexels');
require('dotenv').config();
const fs = require('fs');
const client = createClient(process.env.API_KEY);
const query = 'house';

async function searchPhotos() {
    try {
        const response = await client.photos.search({ query, per_page: 80 });
        const arr =[]
        for (const photo of response.photos){
            arr.push(photo.src.large)
        }
        
        fs.writeFileSync('ImageUrl.json', JSON.stringify(arr, null, 2));
    } catch (error) {
        console.error('Error fetching photos:', error);
    }
}

searchPhotos();