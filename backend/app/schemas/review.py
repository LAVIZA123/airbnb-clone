from pydantic import BaseModel, Field
from app.schemas.listing import ReviewOut


class CreateReviewRequest(BaseModel):
    rating: float = Field(ge=1.0, le=5.0)
    comment: str = Field(min_length=5, max_length=1500)


class ReviewsListResponse(BaseModel):
    reviews: list[ReviewOut]


class CreateReviewResponse(BaseModel):
    review: ReviewOut
    rating: float
    reviewCount: int
