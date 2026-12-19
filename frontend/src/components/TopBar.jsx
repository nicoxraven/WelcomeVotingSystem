import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function TopBar({setPassOpen}) {
    let [loginState, setLoginState] = useState(0)
    const navigate = useNavigate();

    const handleLogoClick = () => {
        
        setLoginState(loginState => loginState + 1);

        if(loginState === 5){
            setLoginState(0);
            navigate('/login')
        }
    }
  return (
    <div className='fixed top-0 left-0 z-50 w-full'>
        <div className='flex p-5 bg-blue-100 justify-between items-center h-24'>
            <div className='flex items-center space-x-3'>
                <img className="w-12 rounded-b-2xl" src="logo.jpeg" alt="" onClick={handleLogoClick}/>
                <div className='space-y-2'>
                    <h2 className='text-sm text-blue-500 font-bold'>University of Computer Studies Meiktila</h2>
                    <h1 className='font-bold text-2xl text-blue-400'>Fresher Welcome 2027</h1>
                </div>
            </div>
            <button onClick={() => setPassOpen(true)} className='bg-blue-400 p-2 rounded-xl cursor-pointer text-white font-bold'>Pass Code</button>
        </div>
    </div>
  )
}
