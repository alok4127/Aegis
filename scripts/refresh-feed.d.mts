export function refresh(options?: {
  target?:string
  directory?:string
  request?:typeof fetch
  build?:()=>void | Promise<void>
  rollback?:boolean
}): Promise<string>
