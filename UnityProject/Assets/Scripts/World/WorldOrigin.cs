using System;
using UnityEngine;

namespace ZeroDay.World {
  public static class WorldOrigin {
    const double EarthRadius = 6378137.0;
    public static Vector3 ToLocal(double latitude, double longitude, double originLat, double originLon) {
      var north = (latitude-originLat) * Math.PI/180.0 * EarthRadius;
      var east = (longitude-originLon) * Math.PI/180.0 * EarthRadius * Math.Cos(originLat*Math.PI/180.0);
      return new Vector3((float)east,0,(float)north);
    }
  }
}
