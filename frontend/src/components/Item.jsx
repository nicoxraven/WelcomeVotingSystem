import React from 'react'

export default function Item({status, taskSelected, admin}) {
  return (
    <div className='space-y-5'>
        <div className={taskSelected ? 
            `flex justify-between border-2 border-gray-200 rounded-2xl p-3 shadow-gray-200 bg-violet-700` : 
            `flex justify-between border-2 border-gray-200 rounded-2xl p-3 shadow-gray-300`}>
                <div className={ `text-gray-400 font-bold space-y-2`}>
                    <div className='flex gap-3'>
                        <p className={taskSelected ? `text-yellow-300 font-bold` : ""}>09:00 AM</p>
                        {taskSelected ? <p className='bg-yellow-300 text-black rounded-2xl px-2'>Live</p> : ""}
                    </div>
                    <p className={taskSelected ? "text-gray-300" : ""}>Check-in & Wristband Pass</p>
                    <p className={taskSelected ? `flex gap-2 items-center text-gray-200` : `flex gap-2 items-center`}><img src="/location.svg" alt="" />Main Lobby</p>
                </div>
                {  
                    
                } 
                {admin ? 
                <div className='flex items-center gap-3'>
                    <button className='bg-amber-200 py-1 cursor-pointer px-2 rounded-2xl font-bold'>Set Live</button>
                    <button className='bg-gray-200 py-1 px-2 cursor-pointer rounded-2xl font-bold'>Done</button>
                </div> 
                : 
                status === "pending" ? 
                    <img src="/clock.svg" alt="" /> :
                    <img src="/check.svg" alt="" />

                }

        </div>
    </div>
  )
}
