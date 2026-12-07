import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'hero' ? [{
    name: 'portrait-hero-preview',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.url === '/') request.url = '/hero.html'
        next()
      })
    },
  }] : [],
  build: { rolldownOptions: { input: ['index.html', 'hero.html'] } },
}))
