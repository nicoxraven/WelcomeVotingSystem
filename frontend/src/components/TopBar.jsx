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
        <div className='flex px-3 py-2 sm:p-5 bg-blue-100 justify-between items-center h-20 sm:h-24 gap-2'>
            <div className='flex items-center gap-2 sm:gap-3 min-w-0'>
                <img className="w-10 sm:w-12 shrink-0 rounded-b-2xl" src="logo.jpeg" alt="" onClick={handleLogoClick}/>
                <div className='space-y-0.5 sm:space-y-1 min-w-0'>
                    <h2 className='text-[13px] sm:text-sm text-blue-500 font-bold truncate'>University of Computer Studies Meiktila</h2>
                    <h1 className='font-bold text-base sm:text-2xl text-blue-400 truncate'>Fresher Welcome 2027</h1>
                </div>
            </div>
            <button onClick={() => setPassOpen(true)} className='bg-blue-400 hover:bg-blue-500 px-3 py-2 sm:px-4 rounded-xl cursor-pointer text-white text-xs sm:text-base font-bold'>Pass Code</button>
        </div>
    </div>
  )
}
