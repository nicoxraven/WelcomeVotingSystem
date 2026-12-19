import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom';

export default function Login() {
    let [email, setEmail] = useState('');
    let [password, setPassword] = useState('');

    let navigate = useNavigate();

    let Submit = (e) => {
        e.preventDefault()
        let user = {
            email,
            password
        }
        console.log(user)
        navigate('/admin')
    }
  return (
    <form className='min-h-[80vh] flex flex-col justify-center items-center px-4' onSubmit={Submit}>
        <div className='w-full max-w-md space-y-6 border border-blue-300 rounded-2xl shadow-xl p-6'>
            <div className='flex flex-col items-center space-y-3 text-center'>
                <img src="/logo.jpeg" alt="" className='w-20 h-20 rounded-2xl'/>
                <p className='bg-blue-300 px-2 rounded-2xl font-bold text-blue-600'>COMMITTEE ACCESS ONLY</p>
                <h1 className='text-2xl font-bold'>Admin Sign In</h1>
            </div>
            <div className='flex flex-col space-y-4'>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className='border-2 bg-blue-100 border-blue-300 shadow-2xl p-2 outline-none rounded-2xl' placeholder='Enter your email'/>
                <input type="passowrd" value={password} onChange={(e) => setPassword(e.target.value)} className='border-2 bg-blue-100 border-blue-300 shadow-2xl p-2 outline-none rounded-2xl' placeholder='Enter your password' />
                <button type='submit' className='w-full cursor-pointer bg-blue-400 p-2 rounded-2xl font-bold text-xl text-white tracking-wide'>Login</button>
            </div>
        </div>
    </form>
  )
}
// {/* <div className="min-h-[80vh] flex items-center justify-center px-4">
  
//   {/* The Card: max-w-md stops it from stretching across the whole monitor */}
//   <div className="w-full max-w-md space-y-4 border border-blue-300 shadow-xl p-6 rounded-2xl bg-white">
    
//     {/* Inner container: flex-col + items-center centers the image, badge, and heading */}
//     <div className="flex flex-col items-center space-y-3 text-center">
//       <img src="/logo.jpeg" alt="Logo" className="w-20 h-20 rounded-full object-cover" />
//       <p className="bg-blue-200 text-blue-800 text-xs font-bold px-3 py-1 rounded-2xl">
//         COMMITTEE ACCESS ONLY
//       </p>
//       <h1 className="text-2xl font-bold">Admin Sign In</h1>
//     </div>

//     {/* Form Inputs & Button: w-full makes them stretch cleanly to match each other */}
//     <div className="flex flex-col space-y-3">
//       <input 
//         className="w-full bg-blue-100 rounded-2xl p-3 border border-blue-200 outline-none" 
//         placeholder="Enter Email" 
//         type="email" 
//       />
//       <input 
//         className="w-full bg-blue-100 rounded-2xl p-3 border border-blue-200 outline-none" 
//         placeholder="Enter Password" 
//         type="password" 
//       />
//       <button className="w-full flex items-center justify-center gap-2 bg-blue-400 hover:bg-blue-500 text-white font-bold cursor-pointer rounded-2xl p-3 border border-blue-400">
//         Login
//       </button>
//     </div>

//   </div>
// </div> */}


