import React from 'react'

export default function EventPlans() {
  return (
    <div className='mt-4 space-y-4 mb-10'>
        <h1 className='text-xl font-bold'>Event Plans</h1>
        <div className='flex w-full space-x-4'>
            <div className='w-full border-1 border-gray-500 rounded-2xl p-3'>
                <img src="/clock.svg" alt="" className='bg-blue-100 p-1 rounded-md' />
                <div>
                    <h2>Live Now</h2>
                    <p>မိန့်ခွန်း-ဒုချုပ်</p>
                </div>
            </div>
            <div className='w-full border-1 border-gray-500 rounded-2xl p-3'>
                <img src="/celebration.svg" alt=""  className='bg-blue-100 p-1 rounded-md
                '/>
                <div >
                    <h2>After-Event</h2>
                    <p>Winners & Photos</p>
                </div>
            </div>
        </div>
    </div>
  )
}
