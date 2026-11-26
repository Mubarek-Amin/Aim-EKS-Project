const express = require('express');
const { MongoClient } = require('mongodb');
const promClient = require('prom-client');
const crypto = require('crypto')
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;
const APP_VERSION = process.env.APP_VERSION;
const client = new MongoClient(process.env.MONGODB_URI);
const register = new promClient.Registry();
promClient.collectDefaultMetrics({register});
const linksCreated = new promClient.Counter({
    name:'links_created_total',
    help:"Total number of links created",
    registers:[register],
});
let db;


app.use(express.json());

app.get('/health',(req,res)=>{
    res.status(200).send('ok');
})
app.get('/version',(req,res)=>{
    res.json({version:APP_VERSION})

})
app.get('/metrics',async(req,res)=>{
    res.set('Content-Type',register.contentType);
    res.end(await register.metrics());

})
app.post('/api/shorten',async(req,res)=>{
    const longUrl= req.body.url;
    const shortCode= crypto.randomBytes(4).toString('hex');
    await db.collection('links').insertOne({longUrl,shortCode});
    linksCreated.inc();
    res.json({shortCode});
})
app.get('/api/links',async(req,res)=>{
    const links = await db.collection('links').find({}).toArray();
    res.json(links);
})
app.get('/:code',async(req,res)=>{
    const shortCode = req.params.code;
    const doc = await db.collection('links').findOne({shortCode});
    if (!doc){    
        return res.status(404).send('Link not found');
    }
    res.redirect(doc.longUrl);
})

client.connect().then(()=>{
    db = client.db('urlshortener');
    app.listen(PORT,() => console.log(`Server running on Port ${PORT}`));
})
.catch((err)=>{
    console.error('DB connection failed:',err)
    process.exit(1);
})
