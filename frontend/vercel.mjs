const backend = new URL(process.env.RENDER_BACKEND_URL ?? '')
if (backend.protocol !== 'https:' || backend.pathname !== '/' || backend.search || backend.hash
  || backend.username || backend.password) throw new Error('Set RENDER_BACKEND_URL to the HTTPS Render origin')

export const config = {
  framework: 'vite',
  installCommand: 'npm ci',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: backend.origin + '/api/:path*' },
    { source: '/staff/:path*', destination: '/index.html' },
    { source: '/events/:path*', destination: '/index.html' },
    { source: '/tickets', destination: '/index.html' },
  ],
  headers: [
    { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
    { source: '/:path*', headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }] },
  ],
}
