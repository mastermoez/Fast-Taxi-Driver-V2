package com.fasttaxi.offlinemap

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FastTaxiOfflineMapModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FastTaxiOfflineMap")

    Function("getStatus") {
      return@Function "Fast Taxi Offline Map Module OK"
    }
  }
}
