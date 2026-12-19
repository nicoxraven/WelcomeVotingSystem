import React from 'react'
import Item from './Item'

export default function StageQueue({admin}) {
  return (
    <div className='mt-5'>
        <h1 className='font-bold text-2xl'>Event Plans & Stage Queue</h1>
        <div className='flex gap-3 mt-5'>
          <div className='space-x-3 border rounded-xl flex justify-between border-blue-100 shadow-xl p-2 flex-1 bg-gray-100'>
            <input type='time'/>
          </div>
          <input type="text" placeholder='Activity title' className='border-blue-200 font-semibold rounded-xl flex-2 shadow-xl p-2 bg-blue-50'/>
          <button className='bg-blue-400 cursor-pointer rounded-xl p-2 text-white font-semibold'><img src="" alt=""/>Add Item</button>
        </div>
        <div className='mt-5 space-y-3'>
          {[1,2,3,4].map((item) => (
            <Item admin={admin} key={item}/>
          ))}
        </div>
        
    </div>
  )
}
