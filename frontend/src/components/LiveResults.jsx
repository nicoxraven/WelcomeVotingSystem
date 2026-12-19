import React from 'react'
import sydney from '../assets/sydney.jpg'

export default function LiveResults() {
    
  return (
    <div>
        <div className='grid grid-cols-3 gap-5'>
            <div className='bg-blue-100 p-3 rounded-2xl'>
                <h2 className='text-gray-500 text-sm font-semibold'>KING BALLOTS</h2>
                <p className='text-2xl font-bold'>545</p>
            </div>
            <div className='bg-blue-100 p-3 rounded-2xl'>
                <h2 className='text-gray-500 text-sm font-semibold'>QUEEN BALLOTS</h2>
                <p className='text-2xl font-bold'>594</p>
            </div>
            <div className='bg-blue-100 p-3 rounded-2xl'>
                <h2 className='text-gray-500 text-sm font-semibold'>ISSUED CODES</h2>
                <p className='text-2xl font-bold'>1000</p>
            </div>
        </div>
        <div className='mt-5 bg-gray-100 rounded-2xl p-5 space-y-4 border-gray-200 border-2 shadow-xl'>
            <div className='flex justify-between items-center'>
                <div className='flex gap-5'>
                    <img src="/vote.svg" alt="" />
                    <h1 className='font-bold text-xl'>King Standings</h1>
                </div>
                <p className='text-gray-400'>545 votes</p>
            </div>
            <div className='border-blue-300 border rounded-2xl p-3 bg-blue-100'>
                <div className='flex items-center justify-between'>
                    <div className='flex gap-5'>
                        <img src={sydney} alt="" className='w-12 h-12 rounded-xl'/>
                        <div>
                            <h1 className='font-bold text-md'>#02 Bar Nyar</h1>
                            <p className='text-gray-400 text-sm'>Computer Science</p>
                        </div>
                    </div>
                    <div>
                        <p className='font-bold'>219</p>
                        <p className='text-sm text-gray-400'>40%</p>
                    </div>
                </div>
                <div>..................</div>
            </div>
        </div>
        
        <div className='mt-5 bg-gray-100 rounded-2xl p-5 space-y-4 border-gray-200 border-2 shadow-xl'>
            <div className='flex justify-between items-center'>
                <div className='flex gap-5'>
                    <img src="/vote.svg" alt="" />
                    <h1 className='font-bold text-xl'>Queen Standings</h1>
                </div>
                <p className='text-gray-400'>545 votes</p>
            </div>
            <div className='border-blue-300 border rounded-2xl p-3 bg-blue-100'>
                <div className='flex items-center justify-between'>
                    <div className='flex gap-5'>
                        <img src={sydney} alt="" className='w-12 h-12 rounded-xl'/>
                        <div>
                            <h1 className='font-bold text-md'>#02 Bar Nyar</h1>
                            <p className='text-gray-400 text-sm'>Computer Science</p>
                        </div>
                    </div>
                    <div>
                        <p className='font-bold'>219</p>
                        <p className='text-sm text-gray-400'>40%</p>
                    </div>
                </div>
                <div>..................</div>
            </div>
        </div>
    </div>
  )
}
