import { useState, useEffect } from 'react'

function App() {
  const [message, setMessage] = useState('')

  useEffect(() => {
    const fetchdata = async () => {
      try {
        const response = await fetch('/api/hello')
        if (!response.ok) {
          throw new Error('データの取得に失敗しました。')
        }
        const data = await response.json()
        setMessage(data.message)
  
      } catch (error) {
        console.error('データの取得に失敗しました：', error)
      }
    }
    fetchdata()
  }, [])

  return <h1>{message}</h1>
}

export default App
