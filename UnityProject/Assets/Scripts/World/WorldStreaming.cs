using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;

namespace ZeroDay.World {
  public sealed class WorldStreaming : MonoBehaviour {
    public double latitude = 48.4647, longitude = 35.0462;
    public float chunkMeters = 500f;
    public int radius = 1;
    public Transform player;
    public Material buildingMaterial;
    readonly Dictionary<Vector2Int, GameObject> loaded = new Dictionary<Vector2Int, GameObject>();
    readonly HashSet<Vector2Int> pending = new HashSet<Vector2Int>();
    double originLatitude, originLongitude;
    void Start(){originLatitude=latitude;originLongitude=longitude;StartCoroutine(UpdateChunks());}
    IEnumerator UpdateChunks(){
      while(enabled){
        if(player!=null){
          var pos=player.position;
          var tile=new Vector2Int(Mathf.FloorToInt(pos.x/chunkMeters),Mathf.FloorToInt(pos.z/chunkMeters));
          for(int y=-radius;y<=radius;y++)for(int x=-radius;x<=radius;x++){
            var key=new Vector2Int(tile.x+x,tile.y+y);
            if(!loaded.ContainsKey(key)&&pending.Add(key))StartCoroutine(Load(key));
          }
          var drop=new List<Vector2Int>();
          foreach(var key in loaded.Keys)if(Mathf.Abs(key.x-tile.x)>radius+1||Mathf.Abs(key.y-tile.y)>radius+1)drop.Add(key);
          foreach(var key in drop){Destroy(loaded[key]);loaded.Remove(key);}
        }
        yield return new WaitForSeconds(.75f);
      }
    }
    IEnumerator Load(Vector2Int key){
      var metersPerLat=111320.0;
      var metersPerLon=111320.0*Math.Cos(originLatitude*Math.PI/180.0);
      var south=originLatitude+key.y*chunkMeters/metersPerLat;
      var west=originLongitude+key.x*chunkMeters/metersPerLon;
      var north=south+chunkMeters/metersPerLat;
      var east=west+chunkMeters/metersPerLon;
      string query=$"[out:json][timeout:25];way[building]({south.ToString(System.Globalization.CultureInfo.InvariantCulture)},{west.ToString(System.Globalization.CultureInfo.InvariantCulture)},{north.ToString(System.Globalization.CultureInfo.InvariantCulture)},{east.ToString(System.Globalization.CultureInfo.InvariantCulture)});out geom;";
      var form=new WWWForm();form.AddField("data",query);
      using(var request=UnityWebRequest.Post("https://overpass-api.de/api/interpreter",form)){
        request.timeout=40;
        yield return request.SendWebRequest();
        if(request.result==UnityWebRequest.Result.Success){
          try{
            var map=JsonUtility.FromJson<MapData>(request.downloadHandler.text);
            var group=new GameObject("Chunk_"+key.x+"_"+key.y);
            if(map?.elements!=null)foreach(var item in map.elements)if(item.geometry!=null&&item.geometry.Count>=4)MakeBuilding(group.transform,item);
            loaded[key]=group;
          }catch(Exception e){Debug.LogWarning("OSM parse failed: "+e.Message);}
        }else Debug.LogWarning("OSM unavailable: "+request.error);
      }
      pending.Remove(key);
    }
    void MakeBuilding(Transform parent,MapFeature item){
      float minX=float.MaxValue,maxX=float.MinValue,minZ=float.MaxValue,maxZ=float.MinValue;
      foreach(var p in item.geometry){var v=WorldOrigin.ToLocal(p.lat,p.lon,originLatitude,originLongitude);minX=Mathf.Min(minX,v.x);maxX=Mathf.Max(maxX,v.x);minZ=Mathf.Min(minZ,v.z);maxZ=Mathf.Max(maxZ,v.z);}
      float h=9; if(item.tags!=null&&float.TryParse(item.tags.height,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out var hh))h=Mathf.Clamp(hh,2,300);
      var go=GameObject.CreatePrimitive(PrimitiveType.Cube);go.name="Building_"+item.id;go.transform.SetParent(parent);
      go.transform.position=new Vector3((minX+maxX)/2,h/2,(minZ+maxZ)/2);go.transform.localScale=new Vector3(Mathf.Max(1,maxX-minX),h,Mathf.Max(1,maxZ-minZ));
      if(buildingMaterial!=null)go.GetComponent<MeshRenderer>().sharedMaterial=buildingMaterial;
    }
  }
}
