
// Ostukorvi  esialgsed testid: 

// import react from 'react'
import { describe, it, expect } from 'vitest'
import { getTotalPrice, getTotalItems } from './cartCalculations'

describe('cartCalculations', () => {

  // This function calculates the total monetary value of all items in the cart by summing up (price × quantity) for each item.
  describe('getTotalPrice', () => {
    // Returns 0 when the cart has no items
    it('returns 0 for empty items', () => {
      expect(getTotalPrice([])).toBe(0)
    })

    // Calculates the total price for a single item as price times quantity
    it('returns price * quantity for a single item', () => {
      expect(getTotalPrice([{ price: 10, quantity: 2 }])).toBe(20)
    })

    // Sums up price * quantity across multiple items in the cart
    it('returns sum of (price * quantity) for multiple items', () => {
      expect(
        getTotalPrice([
          { price: 100, quantity: 1 },
          { price: 25.5, quantity: 2 },
          { price: 5, quantity: 3 },
        ])
      ).toBe(100 + 51 + 15)
    })

    // Correctly handles decimal price values like 99.99
    it('handles decimal prices correctly', () => {
      expect(getTotalPrice([{ price: 99.99, quantity: 2 }])).toBe(199.98)
    })
  })


  // This function counts the total number of items in the cart

  describe('getTotalItems', () => {
    // Returns 0 when there are no items in the cart
    it('returns 0 for empty items', () => {
      // expect(getTotalItems().toBe(0)
      expect(getTotalItems([])).toBe(0)
    })

    // Returns the quantity of a single item
    it('returns quantity for a single item', () => {
      expect(getTotalItems([{ quantity: 3 }])).toBe(3)
    })

    // Sums up the quantities of all items in the cart
    it('returns sum of quantities for multiple items', () => {
      expect(
        getTotalItems([{ quantity: 1 }, { quantity: 2 }, { quantity: 5 }])
      ).toBe(8)
    })
  })
})
