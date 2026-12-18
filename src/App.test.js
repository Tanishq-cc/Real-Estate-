import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";

test("renders the home page", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      properties: [{
        id: 1,
        title: "Admin Added Villa",
        location: "Jaipur",
        purpose: "Buy",
        type: "Villa",
        price: 10000000,
        bedrooms: 4,
        bathrooms: 3,
        area: 2500,
        image: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
      }],
    }),
  });

  window.history.pushState({}, "", "/");
  render(<App />);

  expect(
    screen.getByRole("heading", { level: 1, name: /find a place/i })
  ).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Admin Added Villa" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /Exceptional homes/i })).toBeInTheDocument();
  expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  global.fetch = originalFetch;
});

test("renders the properties page", () => {
  window.history.pushState({}, "", "/properties");
  render(<App />);

  expect(
    screen.getByRole("heading", { name: /find your next place to belong/i })
  ).toBeInTheDocument();
});

test("home search applies location, type, and purpose filters", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ properties: [] }),
  });

  try {
    window.history.pushState({}, "", "/");
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Search by city or location" }), {
      target: { value: "Delhi" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Property type" }), {
      target: { value: "Apartment" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Buy or rent" }), {
      target: { value: "Rent" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByRole("heading", {
      name: "Find your next place to belong.",
    })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Filter by city or location" })).toHaveValue("Delhi");
    expect(screen.getByRole("combobox", { name: "Buy or rent" })).toHaveValue("Rent");
    expect(screen.getByRole("combobox", { name: "Property type" })).toHaveValue("Apartment");
    expect(window.location.search).toContain("location=Delhi");
  } finally {
    global.fetch = originalFetch;
  }
});

test("renders the signup page", () => {
  window.history.pushState({}, "", "/signup");
  render(<App />);

  expect(
    screen.getByRole("heading", { name: /create account/i })
  ).toBeInTheDocument();
});

test("shows a mismatch error on signup", () => {
  window.history.pushState({}, "", "/signup");
  render(<App />);

  fireEvent.change(screen.getByPlaceholderText("Enter your full name"), {
    target: { value: "Test User" },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
    target: { value: "test@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("Create password"), {
    target: { value: "password1" },
  });
  fireEvent.change(screen.getByPlaceholderText("Confirm your password"), {
    target: { value: "password2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send Verification Code" }));

  expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match.");
});

test("sends and verifies a signup email OTP", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: "Verification code sent." }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: "Email verified and account created." }),
    });

  try {
    window.history.pushState({}, "", "/signup");
    render(<App />);

    fireEvent.change(screen.getByPlaceholderText("Enter your full name"), {
      target: { value: "Test User" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Create password"), {
      target: { value: "safe-password" },
    });
    fireEvent.change(screen.getByPlaceholderText("Confirm your password"), {
      target: { value: "safe-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send Verification Code" }));

    expect(await screen.findByLabelText("Email verification code")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Email verification code"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify Email" }));

    expect(await screen.findByRole("link", { name: "Continue to login" })).toBeInTheDocument();
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "http://localhost:4000/api/auth/verify-otp",
      expect.objectContaining({ method: "POST" })
    );
    expect(global.fetch).toHaveBeenCalledTimes(2);
  } finally {
    global.fetch = originalFetch;
  }
});

test("logs in using the backend and keeps the session cookie", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        message: "Login successful.",
        user: { name: "Test User" },
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: { id: 1, name: "Test User", email: "test@example.com" },
      }),
    });

  try {
    window.history.pushState({}, "", "/login");
    render(<App />);

    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your password"), {
      target: { value: "safe-password" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /remember me/i }));
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(
      await screen.findByRole("heading", { name: "Welcome back, Test User." })
    ).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          email: "test@example.com",
          password: "safe-password",
          rememberMe: true,
        }),
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "http://localhost:4000/api/auth/me",
      { credentials: "include" }
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("shows a clear error when the login API returns a server error", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => {
      throw new SyntaxError("The string did not match the expected pattern.");
    },
  });

  try {
    window.history.pushState({}, "", "/login");
    render(<App />);

    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your password"), {
      target: { value: "safe-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Login service is temporarily unavailable. Please try again later."
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("redirects unauthenticated visitors from the dashboard to login", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 401,
    json: async () => ({ error: "Authentication required." }),
  });

  try {
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: /welcome back/i })
    ).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/auth/me",
      { credentials: "include" }
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("uses the dedicated admin login endpoint", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: { id: "admin", name: "EstateHub Admin", role: "admin" },
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: { id: "admin", name: "EstateHub Admin", role: "admin" },
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ properties: [] }),
    });

  try {
    window.history.pushState({}, "", "/admin-login");
    render(<App />);

    fireEvent.change(screen.getByLabelText("Admin email"), {
      target: { value: "admin@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Admin password"), {
      target: { value: "admin-password-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in to admin" }));

    expect(await screen.findByRole("heading", { name: "Manage Properties" })).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/admin/login",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      })
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("opens a property details page", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      properties: [{
        id: 42,
        title: "Premium Garden Villa",
        location: "Jaipur",
        purpose: "Buy",
        type: "Villa",
        price: 15000000,
        bedrooms: 4,
        bathrooms: 3,
        area: 2800,
        image: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
        address: "22 Garden Road, Jaipur",
        description: "A premium garden villa with elegant interiors.",
        yearBuilt: 2024,
        furnishing: "Fully furnished",
        parking: 2,
        floor: "Ground floor",
        amenities: ["Swimming pool", "Gym"],
        broker: {
          name: "Test Broker",
          phone: "+91-9876543210",
          email: "broker@example.com",
          license: "Test License",
          company: "EstateHub Realty",
        },
      }],
    }),
  });

  try {
    window.history.pushState({}, "", "/properties/42");
    render(<App />);

    expect(await screen.findByRole("heading", {
      name: "Premium Garden Villa",
    })).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("A premium garden villa with elegant interiors.")).toBeInTheDocument();
    expect(screen.getByText("Swimming pool")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call broker" })).toHaveAttribute(
      "href",
      "tel:+91-9876543210"
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("submits property ratings to the supported rating endpoint", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        properties: [{
          id: 42,
          title: "Premium Garden Villa",
          location: "Jaipur",
          purpose: "Buy",
          type: "Villa",
          price: 15000000,
          bedrooms: 4,
          bathrooms: 3,
          area: 2800,
          image: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
          ratings: [],
        }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        message: "Thank you for rating this property.",
        ratingAverage: 5,
        ratingCount: 1,
        rating: {
          name: "Test User",
          rating: 5,
          review: "Beautiful home.",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      }),
    });

  try {
    window.history.pushState({}, "", "/properties/42");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Premium Garden Villa" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "5 stars" }));
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Test User" } });
    fireEvent.change(screen.getByLabelText("Review"), { target: { value: "Beautiful home." } });
    fireEvent.click(screen.getByRole("button", { name: "Submit rating" }));

    expect(await screen.findByText("Thank you for rating this property.")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "http://localhost:4000/api/properties/42/rate",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Test User",
          rating: 5,
          review: "Beautiful home.",
        }),
      })
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("sends a property reservation request without requiring login", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        properties: [{
          id: 42,
          title: "Premium Garden Villa",
          location: "Jaipur",
          purpose: "Buy",
          type: "Villa",
          price: 15000000,
          bedrooms: 4,
          bathrooms: 3,
          area: 2800,
          image: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
        }],
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: "Property reservation request sent." }),
    });

  try {
    window.history.pushState({}, "", "/properties/42");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Premium Garden Villa" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reserve property" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Test User" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+91 9876543210" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reservation request" }));

    expect(await screen.findByText("Property reservation request sent.")).toBeInTheDocument();
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      "http://localhost:4000/api/properties/42/reserve",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Test User",
          email: "test@example.com",
          phone: "+91 9876543210",
          message: "",
        }),
      })
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("shows sample property details when live listings are unavailable", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockRejectedValue(new Error("Service unavailable."));

  try {
    window.history.pushState({}, "", "/properties/1");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Luxury Modern Villa" })).toBeInTheDocument();
    expect(screen.getByText(/sample listing is for browsing only/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reservations unavailable" })).toBeDisabled();
  } finally {
    global.fetch = originalFetch;
  }
});

test("switches and persists the color theme", () => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  window.history.pushState({}, "", "/admin-login");
  render(<App />);

  fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(window.localStorage.getItem("estatehub-theme")).toBe("dark");
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});
