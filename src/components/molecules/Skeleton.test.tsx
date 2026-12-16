import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Skeleton } from './Feedback'

describe('Skeleton', () => {
  it('disembunyikan dari pembaca layar', () => {
    // Arrange
    const props = { className: 'h-10 w-full' }

    // Act
    const { container } = render(<Skeleton {...props} />)

    // Assert
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstElementChild).toBeEmptyDOMElement()
  })
})
