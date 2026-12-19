import { useState } from 'react'
import './App.css'
import { Outlet } from 'react-router-dom'
import NavBar from './components/NavBar'
import TopBar from './components/TopBar'
import PassCode from './pages/PassCode'

function App() {
  const [passOpen, setPassOpen] = useState(false)

  return (
    <div className='relative'>
      <TopBar setPassOpen={setPassOpen}/>
      <div className='pb-16 pt-24 w-full px-5'>
        <Outlet/>
      </div>
      <NavBar/>
      {passOpen && (<PassCode setPassOpen={setPassOpen}/>)}
    </div>
  )
}

export default App
