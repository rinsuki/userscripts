export function waitValueByPolling<T>(msec: number, check: () => T | undefined): Promise<T> {
    const firstRes = check()
    if (firstRes != null) return Promise.resolve(firstRes)
    return new Promise(resolve => {
        const timer = setInterval(() => {
            const res = check()
            if (res == null) return
            clearInterval(timer)
            resolve(res)
        }, msec)
    })
}
