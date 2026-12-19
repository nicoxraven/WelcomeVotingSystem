import React from 'react'
import { Link } from 'react-router-dom'

export default function NavBar() {
  const navItemStyle = "flex flex-col items-center text-gray-600 px-3 py-1 rounded-xl cursor-pointer transition-colors hover:text-gray-900 hover:bg-blue-50"
  return (
    // <nav className='fixed bottom-0 left-0 z-50 w-full h-16 bg-gray-300'>
    //     <ul className='flex w-full items-center justify-around p-2'>
    //         <li className='flex flex-col text-gray-400 items-center cursor-pointer hover:text-gray-700 hover:bg-amber-100 hover:rounded-xl hover:p-2'><img src='home.svg' alt="" />Home</li>
    //         <li className='flex flex-col text-gray-400 items-center cursor-pointer hover:text-gray-700 hover:bg-amber-100 hover:rounded-xl hover:p-2'><img src="vote.svg" alt="" />Vote</li>
    //         <li className='flex flex-col text-gray-400 items-center cursor-pointer hover:text-gray-700 hover:bg-amber-100 hover:rounded-xl hover:p-2'><img src="plan.svg" alt="" />Plan</li>
    //         <li className='flex flex-col text-gray-400 items-center cursor-pointer hover:text-gray-700 hover:bg-amber-100 hover:rounded-xl hover:p-2'><img src="gallery.svg" alt="" />Gallery</li>
    //     </ul>
    // </nav>
    <nav className='fixed bottom-0 left-0 z-50 w-full h-16 bg-gray-300'>
      <ul className='flex h-full w-full items-center justify-around p-2 '>
        <li><Link className={navItemStyle} to='/'><img src="/home.svg" alt="" />Home</Link></li>
        <li><Link className={navItemStyle} to='/vote'><img src="/vote.svg" alt="" />Vote</Link></li>
        <li><Link className={navItemStyle} to='/plan'><img src="/plan.svg" alt="" />Plan</Link></li>
        <li><Link className={navItemStyle} to='/gallery'><img src="/gallery.svg" alt="" />Gallery</Link></li>
      </ul>
    </nav>
  )
}
