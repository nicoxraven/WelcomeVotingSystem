import React from 'react'

export default function PassCode({setPassOpen}) {
  return (
    <div className='fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4'>
        <div className='relative w-full bg-gray-200 border-2 border-gray-200 mt-5 p-5 rounded-2xl space-y-3 text-center'>
            <button onClick={() => setPassOpen(false)} className='absolute font-bold text-xl top-1 right-2 bg-gray-300 p-1 rounded-full cursor-pointer hover:text-red-400' >X</button>
            <img src="/key.svg" alt=""className='bg-yellow p-2 rounded-2xl'/>
            <h1 className='font-bold text-2xl'>Enter The Code</h1>
            <p className='text-gray-500'>U can Vote 1 time for each role</p>
            <input type="text" placeholder='6W45FS' maxLength={6} className='bg-blue-50 tracking-widest w-full border-gray-50 text-4xl font-bold rounded-2xl uppercase text-center p-1' />
            <button className='bg-blue-400 w-full text-white font-bold text-xl p-2 rounded-2xl cursor-pointer'>Unlock Ballot</button>
        </div>
    </div>
  )
}
