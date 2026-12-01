export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
    const isForm = options.body instanceof FormData
    const res = await fetch(`/api${path}`, {
        ...options,
        credentials: 'include',
        headers: isForm ? options.headers : { 'Content-Type': 'application/json', ...options.headers },
    })

    if (!res.ok){
        const body = await res.json().catch(() => ({}))
        const detail = body.detail
        throw new Error(
            typeof detail === 'string' ? detail : 'Zkontroluj vyplněné údaje',
        )
        
    }
    return res.status === 204 ? (undefined as T) : res.json()
}
