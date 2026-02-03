import copy
from fastapi.testclient import TestClient
from src.app import app, activities

client = TestClient(app)


def setup_function():
    # Keep a snapshot to restore after each test
    setup_function._orig = copy.deepcopy(activities)


def teardown_function():
    # Restore original activities
    activities.clear()
    activities.update(setup_function._orig)


def test_get_activities():
    resp = client.get("/activities")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, dict)
    assert "Chess Club" in data


def test_signup_and_remove_flow():
    name = "Test Club"
    # create a fresh activity for this test
    activities[name] = {
        "description": "Test",
        "schedule": "Now",
        "max_participants": 2,
        "participants": []
    }

    # signup first user
    resp = client.post(f"/activities/{name}/signup", params={"email": "a@x.com"})
    assert resp.status_code == 200
    assert "Signed up a@x.com" in resp.json().get("message", "")
    assert "a@x.com" in activities[name]["participants"]

    # signup second user
    resp = client.post(f"/activities/{name}/signup", params={"email": "b@x.com"})
    assert resp.status_code == 200
    assert "b@x.com" in activities[name]["participants"]

    # now at capacity, next signup should fail
    resp = client.post(f"/activities/{name}/signup", params={"email": "c@x.com"})
    assert resp.status_code == 400
    assert resp.json().get("detail") == "Activity is full"

    # remove a user
    resp = client.delete(f"/activities/{name}/remove", params={"email": "a@x.com"})
    assert resp.status_code == 200
    assert "Removed a@x.com" in resp.json().get("message", "")
    assert "a@x.com" not in activities[name]["participants"]


def test_signup_duplicate_and_errors():
    name = "Dup Club"
    activities[name] = {
        "description": "Dup",
        "schedule": "Later",
        "max_participants": 3,
        "participants": ["dupe@mergington.edu"]
    }

    # duplicate signup
    resp = client.post(f"/activities/{name}/signup", params={"email": "dupe@mergington.edu"})
    assert resp.status_code == 400
    assert resp.json().get("detail") == "Student already signed up for this activity"

    # remove non-signed student
    resp = client.delete(f"/activities/{name}/remove", params={"email": "not@here.edu"})
    assert resp.status_code == 400
    assert resp.json().get("detail") == "Student not signed up for this activity"

    # remove from non-existing activity
    resp = client.delete(f"/activities/NoSuch/remove", params={"email": "x@x.com"})
    assert resp.status_code == 404


def test_signup_nonexistent_activity():
    resp = client.post(f"/activities/NoSuch/signup", params={"email": "x@x.com"})
    assert resp.status_code == 404
