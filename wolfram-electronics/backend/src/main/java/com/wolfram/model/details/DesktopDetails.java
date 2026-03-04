package com.wolfram.model.details;

import jakarta.persistence.*;
import lombok.*;

import com.wolfram.model.Product;


// Category-specific details for DESKTOPS.
// Shared primary key with Product (product_id = id).

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DesktopDetails {
  @Id
  @Column(name = "product_id")
  private Long id; 
  // shared PK (see if must be changed later)
  // mul on peavalu. Kas peaks jooma teed, või hoopis Ibumetin võtma? Kurat see pole ju nii tõsine


  @OneToOne
  @MapsId
  @JoinColumn(name = "product_id")
  private Product product;

  @Column(nullable = false)
  private String cpuModel;

  @Column(nullable = false)
  private Integer ramGb;

  @Column(nullable = false)
  private Integer storageGb;
  private String gpuModel;
  private Integer psuWattage;
  private String formFactor;
}
