import React from 'react'
import { Link } from 'react-router-dom'

export default function () {
    const buttonStyles = "bg-gray-200 px-3 py-2 w-full hover:bg-blue-400 hover:text-white rounded-xl cursor-pointer flex items-center space-x-3"
  return (
    <div className='w-full mx-auto bg-blue-300 shadow-sm shadow-gray-500 p-2 mt-5 rounded-4xl'>
        <div className='flex flex-col items-center p-3 space-y-3'>
            <img src="/logo.jpeg" className='rounded-b-2xl' alt="" />
            <div className='flex space-x-1.5 border-1 px-3 py-1 bg-blue-200 rounded-2xl border-blue-400 text-blue-700 font-bold'>
                <img src="/active.svg" alt="" />
                <span>Voting Open - Ends : 4:00 PM</span>
            </div>
            <h1 className='text-2xl font-bold text-blue-800 text-shadow-gray-200'>King Queen Selection 2027</h1>
            <div className='w-full flex justify-between space-x-3'>
                <Link to='/vote' className={buttonStyles}><img src="/vote.svg" alt="" /><span>Vote Now</span></Link>
                <Link to='/plan' className={buttonStyles}><img src="/plan.svg" alt="" /><span>Event Plan</span></Link>
            </div>
        </div>
    </div>
  )
}
