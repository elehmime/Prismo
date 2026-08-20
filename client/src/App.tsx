import { ping } from '@orapa/engine'

export default function App() {
  return (
    <h1 className="text-3xl font-bold text-emerald-500 underline">
      client engine: {ping()}
    </h1>
  )
}