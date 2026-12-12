using System;
using System.Collections.Generic;

namespace ZeroDay.World {
  [Serializable] public class MapData { public List<MapFeature> elements = new List<MapFeature>(); }
  [Serializable] public class MapFeature {
    public long id;
    public string type;
    public List<GeoPoint> geometry;
    public MapTags tags;
  }
  [Serializable] public class GeoPoint { public double lat; public double lon; }
  [Serializable] public class MapTags {
    public string building;
    public string highway;
    public string height;
    public string name;
  }
}
