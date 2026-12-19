import express from "express"
import pg from "pg"
import 'dotenv/config'
import pool from "./db/pool.js"
import crypto from "crypto"
const app = express()
const PORT = process.env.PORT || 3000
// Middleware
app.use(express.json())

app.get('/health', async (req, res) => { 
  await pool.query("SELECT 1")
  res.json({ok:true})
    
})

app.post("/api/links", async (req, res) => {

  try {
    const { originalUrl } = req.body

    if (!originalUrl) { 
      return res.statusCode(400).json({ error: 'originalUrl is required' })
    }

    try {
      new URL(originalUrl)
    } catch { 
      return res.status(400).json({ error: 'Invalid URL' })
    }
    
    for (let attempt = 1; attempt <= 3; attempt++) { 
      const shortCode = crypto.randomBytes(5).toString('hex') 
       try {
      const result = await pool.query(
        'INSERT INTO links (short_code, original_url) VALUES ($1,$2) RETURNING short_code, original_url',
        [shortCode, originalUrl]
      )
      const row = result.rows[0]
      


    } catch { 

    }
    }
    
    const shortUrl = `${req.protocol}://${req.get('host')}/${row.short_code}`
    res.status(201).json({
      shortCode: row.short_code,
      shortUrl,
    })
  } catch (err) { 
    console.error(err)
    res.status(500).json({ error: 'Server error' })
  }
}) 



app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})