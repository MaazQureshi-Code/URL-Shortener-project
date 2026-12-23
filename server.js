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
function generateShortCode() {
  return crypto.randomBytes(6).toString('base64url').slice(0, 6)
}

app.post("/api/links", async (req, res) => {
  try {
    const { originalUrl } = req.body

    if (!originalUrl) {
      return res.status(400).json({ error: 'originalUrl is required' })
    }

    // 1. Validate it's a real URL
    try {
      const parsed = new URL(originalUrl)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return res.status(400).json({ error: 'Only http and https URLs are allowed' })
      }
    } catch {
      return res.status(400).json({ error: 'Invalid URL' })
    }

    // 2. Insert with collision retry (up to 3 attempts)
    let row = null

    for (let attempt = 1; attempt <= 3; attempt++) {
      const shortCode = generateShortCode()

      try {
        // SAFE: parameterized query prevents SQL injection
        const result = await pool.query(
          'INSERT INTO links (short_code, original_url) VALUES ($1, $2) RETURNING short_code, original_url',
          [shortCode, originalUrl]
        )
        row = result.rows[0]
        break // success, exit the loop
      } catch (err) {
        // 23505 = unique_violation (short_code already exists)
        if (err.code === '23505' && attempt < 3) {
          console.log(`Collision on attempt ${attempt}, retrying...`)
          continue // try again with a new random code
        }
        throw err // real error or out of retries -> let outer catch handle it
      }
    }

    // 3. Build shortUrl and respond
    const shortUrl = `${req.protocol}://${req.get('host')}/${row.short_code}`

    res.status(201).json({
      shortCode: row.short_code,
      shortUrl,
    })
  } catch (err) {
    console.error("ERROR:", err)
    res.status(500).json({ error: 'Server error' })
  }
})

app.get("/:code", async (req, res) => {
  const { code } = req.params

  // Optional: this check is usually unnecessary because Express won't match empty segments
  if (!code) {
    return res.status(400).json({ error: "code is required" })
  }

  try {
    const result = await pool.query(
      'SELECT original_url FROM links WHERE short_code = $1',
      [code]
    )

    const row = result.rows[0]

    if (!row) {
      return res.status(404).json({ error: 'Link not found' })
    }

    // FIX: column is original_url (snake_case), not originalUrl
    return res.redirect(302, row.original_url)

  } catch (err) {
    console.error("ERROR:", err)
    res.status(500).json({ error: 'Server error' })
  }
})
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})