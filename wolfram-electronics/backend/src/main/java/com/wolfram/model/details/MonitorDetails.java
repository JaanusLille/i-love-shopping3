package com.wolfram.model.details;

import jakarta.persistence.*;
import lombok.*;


import com.wolfram.model.Product;


// Category-specific details for MONITORS
// Shared primary key with Product (product_id = id)
 

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonitorDetails {
  @Id
  @Column(name = "product_id")
  private Long id;
   // shared PK

  @OneToOne
  @MapsId
  @JoinColumn(name = "product_id")
  private Product product;

  private Double sizeInches;

  @Column(nullable = false)

  private Integer resolutionWidth;
  // 2560
  @Column(nullable = false)
  private Integer resolutionHeight;
  // 1440
  private Integer refreshRateHz;
  // 144
  private String panelType;
  // IPS / VA / TN / OLED
}
