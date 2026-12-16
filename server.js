import express from "express"
import pg from "pg"
import 'dotenv/config'
import pool from "./db/pool.js"
const app = express()
const PORT = process.env.PORT || 3000
// Middleware
app.use(express.json())




app.get('/health', async (req, res) => { 

  await pool.query("SELECT 1")
  res.json({ok:true})
    
})



// 
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})