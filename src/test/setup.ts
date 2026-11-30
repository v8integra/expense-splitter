import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // Each test starts on the Groups page with nothing saved.
  localStorage.clear()
  window.location.hash = ''
})
