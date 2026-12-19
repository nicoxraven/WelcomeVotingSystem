import React from 'react'

export default function Gallery() {
  return (
    <div>
      <div className='w-full border-1 shadow-blue-200 p-3 rounded-2xl bg-blue-400 space-y-3 mt-5'>
        <div className='bg-gray-100 rounded-2xl flex gap-3 px-3 py-1 max-w-80'>
          <img src="/celebration.svg" alt="" />
          <h1>RESULTS UNLOCK AT 4:00 PM</h1>
        </div>
        <h1 className='text-3xl font-bold text-white'>2027 Winners</h1>
        <div className='flex gap-3 font-bold'>
          <div className='w-full bg-blue-200 p-3 shadow-sm shadow-gray-50 rounded-2xl cursor-pointer'>
            <h3 className=''>2027 KING</h3>
            <p className='text-gray-400'>Announcing Soon</p>
          </div>
          <div className='w-full bg-blue-200 p-3 shadow-sm shadow-gray-50 rounded-2xl cursor-pointer'>
            <h3 className=''>2027 QUEEN</h3>
            <p className='text-gray-400'>Announcing Soon</p>
          </div>
        </div>
      </div>

      <div className='mt-5'>
        <h1 className='text-xl font-bold'>Event Moments</h1>
        <div>
          <img src="" alt="" />
          <img src="" alt="" />
          <img src="" alt="" />
          <img src="" alt="" />
        </div>
      </div>
    </div>
  )
}
